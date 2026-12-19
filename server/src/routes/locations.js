import { Router } from 'express';
import { db } from '../db/index.js';
import { config } from '../config.js';
import { requireAuth, sanitizeUser } from '../auth.js';
import { CAMPUS_LOCATIONS, distanceMeters, estimateWalkMinutes, HOSTELS } from '../utils/geo.js';

const router = Router();
const USE_GOOGLE = Boolean(config.googleMapsApiKey && process.env.USE_GOOGLE_MAPS === 'true');

router.get('/presets', (_req, res) => {
  res.json({
    locations: CAMPUS_LOCATIONS,
    hostels: HOSTELS,
    mapProvider: USE_GOOGLE ? 'google-maps' : 'openstreetmap',
  });
});

// Free real-world reverse geocoding via OpenStreetMap Nominatim
// (Google Geocoding only runs when USE_GOOGLE_MAPS=true is explicitly enabled.)
router.get('/reverse-geocode', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
  }

  if (USE_GOOGLE) {
    try {
      const gUrl =
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}` +
        `&key=${encodeURIComponent(config.googleMapsApiKey)}`;
      const gRes = await fetch(gUrl, { signal: AbortSignal.timeout(5000) });
      const gData = await gRes.json();
      if (gData.status === 'OK' && gData.results?.length) {
        const best = gData.results[0];
        return res.json({
          source: 'google-maps',
          lat,
          lng,
          label: best.formatted_address,
          shortName: best.address_components?.[0]?.short_name || best.formatted_address.split(',')[0],
        });
      }
    } catch (err) {
      console.warn('[geo] Google Geocoding failed, using OpenStreetMap:', err.message);
    }
  }

  try {
    const nUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
    const nRes = await fetch(nUrl, {
      headers: { 'User-Agent': 'WinterBuddyCampusApp/1.0 (localhost)' },
      signal: AbortSignal.timeout(6000),
    });
    if (nRes.ok) {
      const nData = await nRes.json();
      const addr = nData.address || {};
      const primary =
        addr.amenity || addr.building || addr.university || addr.college || addr.hostel || addr.road || nData.name;
      const area = addr.suburb || addr.neighbourhood || addr.city_district || addr.city || addr.town;
      const shortName = [primary, area].filter(Boolean).slice(0, 2).join(', ') || 'Live GPS Location';
      return res.json({
        source: 'openstreetmap-nominatim',
        lat,
        lng,
        label: nData.display_name || shortName,
        shortName,
      });
    }
  } catch (err) {
    console.warn('[geo] Nominatim reverse geocode unavailable:', err.message);
  }

  return res.json({
    source: 'coordinates-fallback',
    lat,
    lng,
    label: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    shortName: `Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
  });
});

// Free real-world place search via OpenStreetMap Nominatim (plus optional bias near campus/user)
router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (q.length < 2) return res.json({ results: [] });

  // Also include matching campus presets at the top
  const localMatches = CAMPUS_LOCATIONS.filter((l) =>
    l.name.toLowerCase().includes(q.toLowerCase())
  ).map((l) => ({
    id: l.id,
    name: l.name,
    address: `${l.category} · Campus Preset`,
    lat: l.lat,
    lng: l.lng,
    isPreset: true,
  }));

  try {
    let viewboxParam = '';
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const delta = 0.08;
      viewboxParam = `&viewbox=${lng - delta},${lat + delta},${lng + delta},${lat - delta}`;
    }
    const nUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=${encodeURIComponent(q)}${viewboxParam}`;
    const nRes = await fetch(nUrl, {
      headers: { 'User-Agent': 'WinterBuddyCampusApp/1.0 (localhost)' },
      signal: AbortSignal.timeout(6000),
    });
    if (nRes.ok) {
      const rows = await nRes.json();
      const osmMatches = rows.map((r) => ({
        id: `osm-${r.place_id}`,
        name: r.name || r.display_name.split(',')[0],
        address: r.display_name,
        lat: Number(r.lat),
        lng: Number(r.lon),
        isPreset: false,
      }));
      return res.json({
        source: 'openstreetmap-nominatim',
        results: [...localMatches, ...osmMatches].slice(0, 7),
      });
    }
  } catch (err) {
    console.warn('[geo] Nominatim search unavailable:', err.message);
  }

  return res.json({ source: 'campus-presets', results: localMatches });
});

// Free real-world walking route geometry, distance & ETA via OSRM (OpenStreetMap routing)
router.get('/route', async (req, res) => {
  const startLat = Number(req.query.startLat);
  const startLng = Number(req.query.startLng);
  const endLat = Number(req.query.endLat);
  const endLng = Number(req.query.endLng);

  if (![startLat, startLng, endLat, endLng].every(Number.isFinite)) {
    return res.status(400).json({ error: 'Valid startLat, startLng, endLat, and endLng are required.' });
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/foot/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (r.ok) {
      const data = await r.json();
      const route = data.routes?.[0];
      if (route?.geometry?.coordinates?.length) {
        // GeoJSON is [lng, lat] -> Leaflet uses [lat, lng]
        const path = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        const distM = Math.round(route.distance);
        return res.json({
          source: 'osrm-openstreetmap',
          path,
          distanceMeters: distM,
          durationMinutes: Math.max(1, Math.round(route.duration / 60)),
        });
      }
    }
  } catch (err) {
    console.warn('[geo] OSRM walking route unavailable, using straight line:', err.message);
  }

  const distM = distanceMeters(startLat, startLng, endLat, endLng) || 0;
  return res.json({
    source: 'haversine-fallback',
    path: [
      [startLat, startLng],
      [endLat, endLng],
    ],
    distanceMeters: distM,
    durationMinutes: estimateWalkMinutes(distM),
  });
});

router.post('/ping', requireAuth, async (req, res) => {
  try {
    const { lat, lng, location_name, is_roaming, roaming_note } = req.body || {};
    if (lat == null || lng == null || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) {
      return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    }
    const patch = {
      last_lat: Number(lat),
      last_lng: Number(lng),
      last_seen_at: new Date().toISOString(),
    };
    if (location_name !== undefined) patch.last_location_name = String(location_name);
    if (is_roaming !== undefined) patch.is_roaming = Boolean(is_roaming);
    if (roaming_note !== undefined) patch.roaming_note = String(roaming_note);

    const updated = await db.updateUser(req.userId, patch);
    if (!updated) return res.status(404).json({ error: 'User not found.' });

    const io = req.app.get('io');
    if (io) io.emit('presence:update', { user: sanitizeUser(updated) });

    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

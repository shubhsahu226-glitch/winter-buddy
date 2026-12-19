import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ExternalLink, Layers, MapPin, Navigation } from 'lucide-react';
import { api } from '../lib/api.js';

const TILE_LAYERS = {
  dark: {
    label: 'Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  street: {
    label: 'Street',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
};

function createMarkerIcon(color, label = '', ring = false) {
  return L.divIcon({
    className: 'wb-custom-marker',
    html: `
      <div style="
        display:flex;
        align-items:center;
        justify-content:center;
        width:${ring ? 26 : 19}px;
        height:${ring ? 26 : 19}px;
        border-radius:999px;
        background:${color};
        border:2px solid #f8fafc;
        box-shadow:0 0 0 ${ring ? 6 : 3}px ${color}44, 0 4px 14px rgba(0,0,0,0.45);
        color:#081221;
        font-size:10px;
        font-weight:800;
      ">${label}</div>
    `,
    iconSize: [ring ? 26 : 19, ring ? 26 : 19],
    iconAnchor: [ring ? 13 : 9.5, ring ? 13 : 9.5],
  });
}

function formatDist(m) {
  if (m == null) return '';
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(2)} km`;
}

function buildDirectionsUrl(myPosition, activeRoute) {
  if (activeRoute?.start && activeRoute?.end) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${activeRoute.start.lat}%2C${activeRoute.start.lng}%3B${activeRoute.end.lat}%2C${activeRoute.end.lng}`;
  }
  if (myPosition?.lat != null && myPosition?.lng != null) {
    return `https://www.openstreetmap.org/?mlat=${myPosition.lat}&mlon=${myPosition.lng}#map=16/${myPosition.lat}/${myPosition.lng}`;
  }
  return 'https://www.openstreetmap.org';
}

export default function CampusMap({
  center = [28.545, 77.1926],
  myPosition = null,
  activeRoute = null,
  walkers = [],
  meets = [],
  pickMode = null,
  onMapClick = null,
  height = 360,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [tileMode, setTileMode] = useState('dark');
  const [routeMeta, setRouteMeta] = useState(null); // { path, distanceMeters, durationMinutes, source }

  // Initialize free Leaflet + OpenStreetMap map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { center, zoom: 16, zoomControl: true });
    tileRef.current = L.tileLayer(TILE_LAYERS.dark.url, {
      attribution: TILE_LAYERS.dark.attribution,
      maxZoom: 19,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Swap Dark <-> Street OpenStreetMap tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    const chosen = TILE_LAYERS[tileMode];
    tileRef.current = L.tileLayer(chosen.url, {
      attribution: chosen.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [tileMode]);

  // Fetch real walking route polyline via free OSRM backend proxy
  useEffect(() => {
    if (!activeRoute?.start?.lat || !activeRoute?.end?.lat) {
      setRouteMeta(null);
      return;
    }
    let cancelled = false;
    const qs = new URLSearchParams({
      startLat: String(activeRoute.start.lat),
      startLng: String(activeRoute.start.lng),
      endLat: String(activeRoute.end.lat),
      endLng: String(activeRoute.end.lng),
    });
    api
      .get(`/locations/route?${qs.toString()}`)
      .then((data) => {
        if (!cancelled) setRouteMeta(data);
      })
      .catch(() => {
        if (!cancelled) setRouteMeta(null);
      });
    return () => {
      cancelled = true;
    };
  }, [
    activeRoute?.start?.lat,
    activeRoute?.start?.lng,
    activeRoute?.end?.lat,
    activeRoute?.end?.lng,
  ]);

  // Click-to-pin handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handleClick = (e) => {
      if (pickMode && onMapClick) onMapClick(e.latlng.lat, e.latlng.lng, pickMode);
    };
    map.on('click', handleClick);
    return () => map.off('click', handleClick);
  }, [pickMode, onMapClick]);

  // Render markers, walkers, meets & real walking route
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = [];

    if (myPosition?.lat != null && myPosition?.lng != null) {
      L.marker([myPosition.lat, myPosition.lng], {
        icon: createMarkerIcon('#38bdf8', 'U', true),
      })
        .bindPopup(`<strong>You</strong><br/>${myPosition.label || 'Your location'}`)
        .addTo(group);
      bounds.push([myPosition.lat, myPosition.lng]);
    }

    if (activeRoute?.start?.lat != null && activeRoute?.end?.lat != null) {
      const startPt = [activeRoute.start.lat, activeRoute.start.lng];
      const endPt = [activeRoute.end.lat, activeRoute.end.lng];
      const polylineCoords =
        routeMeta?.path?.length >= 2 ? routeMeta.path : [startPt, endPt];

      // Subtle glow underlay + crisp route line
      L.polyline(polylineCoords, {
        color: '#fbbf24',
        weight: 8,
        opacity: 0.22,
      }).addTo(group);
      L.polyline(polylineCoords, {
        color: '#fbbf24',
        weight: 4,
        opacity: 0.95,
        dashArray: routeMeta?.source === 'osrm-openstreetmap' ? undefined : '8 8',
      }).addTo(group);

      L.marker(startPt, { icon: createMarkerIcon('#34d399', 'S', true) })
        .bindPopup(`<strong>Start:</strong> ${activeRoute.start.name}`)
        .addTo(group);
      L.marker(endPt, { icon: createMarkerIcon('#fbbf24', 'E', true) })
        .bindPopup(`<strong>Destination:</strong> ${activeRoute.end.name}`)
        .addTo(group);
      bounds.push(startPt, endPt);
    }

    for (const item of walkers) {
      const j = item.activeJourney;
      const lat = j ? j.start_lat : item.user?.last_lat;
      const lng = j ? j.start_lng : item.user?.last_lng;
      if (lat == null || lng == null) continue;
      const color = item.isFriend ? '#34d399' : '#a78bfa';
      L.marker([lat, lng], {
        icon: createMarkerIcon(color, item.isFriend ? 'F' : '•', false),
      })
        .bindPopup(
          j
            ? `<strong>${item.user.name}</strong> (${item.isFriend ? 'Friend' : 'Student'})<br/>${j.start_name} → ${j.end_name}<br/>${item.distanceLabel || ''}`
            : `<strong>${item.user.name}</strong> (${item.isFriend ? 'Friend' : 'Student'})<br/>${item.user.roaming_note || item.user.last_location_name || 'On campus'}<br/>${item.distanceLabel || ''}`
        )
        .addTo(group);
      if (j) {
        L.polyline(
          [
            [j.start_lat, j.start_lng],
            [j.end_lat, j.end_lng],
          ],
          { color, weight: 2, opacity: 0.38, dashArray: '4 6' }
        ).addTo(group);
      }
      bounds.push([lat, lng]);
    }

    for (const m of meets) {
      if (m.meet_lat == null || m.meet_lng == null) continue;
      L.marker([m.meet_lat, m.meet_lng], {
        icon: createMarkerIcon(m.visibility === 'private' ? '#fb7185' : '#fbbf24', 'G', false),
      })
        .bindPopup(
          `<strong>${m.title}</strong><br/>${m.visibility === 'private' ? 'Private' : 'Public'} Meet<br/>${m.meet_point} → ${m.destination}<br/>${m.memberCount}/${m.max_members} joined`
        )
        .addTo(group);
      bounds.push([m.meet_lat, m.meet_lng]);
    }

    if (bounds.length >= 2) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 16);
    }
  }, [myPosition, activeRoute, routeMeta, walkers, meets]);

  const directionsUrl = buildDirectionsUrl(myPosition, activeRoute);

  return (
    <div style={{ position: 'relative' }}>
      <div className="wb-map-container" style={{ height, cursor: pickMode ? 'crosshair' : 'grab' }}>
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Top-right Dark / Street free tile toggle */}
      <button
        type="button"
        onClick={() => setTileMode((m) => (m === 'dark' ? 'street' : 'dark'))}
        className="btn btn-glass btn-sm"
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 500,
          background: 'rgba(8, 17, 32, 0.84)',
          backdropFilter: 'blur(10px)',
          fontSize: '0.73rem',
          padding: '6px 11px',
        }}
        title="Switch OpenStreetMap style"
      >
        <Layers size={12} /> {tileMode === 'dark' ? 'Street View' : 'Dark View'}
      </button>

      {/* Bottom floating info & OpenStreetMap walking directions */}
      <div
        style={{
          position: 'absolute',
          bottom: 12,
          left: 12,
          right: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          pointerEvents: 'none',
          zIndex: 500,
        }}
      >
        <span
          className="badge badge-cyan"
          style={{
            pointerEvents: 'auto',
            background: 'rgba(8, 17, 32, 0.86)',
            backdropFilter: 'blur(10px)',
            fontSize: '0.73rem',
          }}
        >
          <MapPin size={12} color="#7dd3fc" />
          OpenStreetMap Free
          {myPosition?.label ? ` · ${myPosition.label}` : ''}
        </span>

        <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto' }}>
          {routeMeta?.distanceMeters > 0 && (
            <span
              className="badge badge-amber"
              style={{
                background: 'rgba(8, 17, 32, 0.86)',
                backdropFilter: 'blur(10px)',
                fontSize: '0.73rem',
              }}
            >
              <Navigation size={11} />
              {formatDist(routeMeta.distanceMeters)} · ~{routeMeta.durationMinutes} min walk
            </span>
          )}
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-glass btn-sm"
            style={{
              background: 'rgba(8, 17, 32, 0.86)',
              backdropFilter: 'blur(10px)',
              fontSize: '0.73rem',
              padding: '5px 10px',
            }}
          >
            <ExternalLink size={12} /> Directions
          </a>
        </div>
      </div>
    </div>
  );
}

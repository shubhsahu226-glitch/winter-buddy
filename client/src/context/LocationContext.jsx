import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const LocationContext = createContext(null);
const DEFAULT_COORDS = { lat: 28.545, lng: 77.1926, label: 'Campus Center', address: '' };

export function LocationProvider({ children }) {
  const { user } = useAuth();
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [permission, setPermission] = useState('prompt'); // prompt | granted | denied | unsupported
  const [locating, setLocating] = useState(false);
  const [presets, setPresets] = useState([]);
  const [hostels, setHostels] = useState([]);
  const [googleMapsConfigured, setGoogleMapsConfigured] = useState(false);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    api
      .get('/locations/presets')
      .then((d) => {
        setPresets(d.locations || []);
        setHostels(d.hostels || []);
        setGoogleMapsConfigured(Boolean(d.googleMapsConfigured));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.last_lat != null && user?.last_lng != null) {
      setCoords((prev) =>
        prev === DEFAULT_COORDS
          ? {
              lat: user.last_lat,
              lng: user.last_lng,
              label: user.last_location_name || 'Campus Zone',
              address: '',
            }
          : prev
      );
    }
  }, [user]);

  const reverseGeocode = useCallback(async (lat, lng) => {
    try {
      const geo = await api.get(`/locations/reverse-geocode?lat=${lat}&lng=${lng}`);
      return {
        label: geo.shortName || 'Live GPS Location',
        address: geo.label || '',
        source: geo.source,
      };
    } catch {
      return { label: 'Live GPS Location', address: `${lat.toFixed(4)}, ${lng.toFixed(4)}` };
    }
  }, []);

  const searchPlaces = useCallback(async (query, nearLat, nearLng) => {
    if (!query || query.trim().length < 2) return [];
    try {
      const qs = new URLSearchParams({ q: query.trim() });
      if (nearLat != null && nearLng != null) {
        qs.set('lat', String(nearLat));
        qs.set('lng', String(nearLng));
      }
      const d = await api.get(`/locations/search?${qs.toString()}`);
      return d.results || [];
    } catch {
      return [];
    }
  }, []);

  const syncLocationToServer = useCallback(
    async (next) => {
      if (!user) return;
      try {
        await api.post('/locations/ping', {
          lat: next.lat,
          lng: next.lng,
          location_name: next.label || 'Live GPS Location',
        });
      } catch {
        // Silent background sync
      }
    },
    [user]
  );

  const requestLocationPermission = useCallback(async () => {
    if (!navigator.geolocation) {
      setPermission('unsupported');
      const reason = 'Geolocation is not supported in this browser. Pick a spot on the map instead.';
      setLocationError(reason);
      return { ok: false, reason };
    }
    setLocating(true);
    setLocationError('');

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const geo = await reverseGeocode(lat, lng);
          const next = { lat, lng, label: geo.label, address: geo.address, source: geo.source };
          setCoords(next);
          setPermission('granted');
          setLocating(false);
          await syncLocationToServer(next);
          resolve({ ok: true, coords: next });
        },
        (err) => {
          setLocating(false);
          setPermission(err.code === 1 ? 'denied' : 'prompt');
          const reason =
            err.code === 1
              ? 'Location permission denied. Search a place or click a pin on the map instead.'
              : 'Could not read GPS signal right now. Using campus fallback coordinates.';
          setLocationError(reason);
          resolve({ ok: false, reason });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 20000 }
      );
    });
  }, [reverseGeocode, syncLocationToServer]);

  const setManualLocation = useCallback(
    async (lat, lng, customLabel = '') => {
      const nLat = Number(lat);
      const nLng = Number(lng);
      let label = customLabel;
      let address = '';
      if (!label) {
        const geo = await reverseGeocode(nLat, nLng);
        label = geo.label;
        address = geo.address;
      }
      const next = { lat: nLat, lng: nLng, label: label || 'Selected Pin', address };
      setCoords(next);
      setLocationError('');
      await syncLocationToServer(next);
      return next;
    },
    [reverseGeocode, syncLocationToServer]
  );

  return (
    <LocationContext.Provider
      value={{
        coords,
        permission,
        locating,
        locationError,
        presets,
        hostels,
        googleMapsConfigured,
        requestLocationPermission,
        requestLocation: requestLocationPermission,
        setManualLocation,
        reverseGeocode,
        searchPlaces,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationCtx() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationCtx must be used inside LocationProvider');
  return ctx;
}

export const useLocationContext = useLocationCtx;

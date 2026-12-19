// Campus landmarks (centered around default demo coordinates, works seamlessly
// with real browser GPS coordinates too — relative distances use Haversine).
export const CAMPUS_LOCATIONS = [
  { id: 'loc-lib', name: 'Central Library', category: 'Academic', lat: 28.5456, lng: 77.1912 },
  { id: 'loc-cafe', name: 'Night Canteen & Cafe', category: 'Hangout', lat: 28.5463, lng: 77.1931 },
  { id: 'loc-lab', name: 'Innovation & CS Block', category: 'Academic', lat: 28.5444, lng: 77.1904 },
  { id: 'loc-sac', name: 'Student Activity Center', category: 'Hangout', lat: 28.5468, lng: 77.1945 },
  { id: 'loc-gate', name: 'Main Gate (Gate 1)', category: 'Gate', lat: 28.5478, lng: 77.1922 },
  { id: 'loc-gym', name: 'Indoor Sports Complex', category: 'Sports', lat: 28.5432, lng: 77.1949 },
  { id: 'loc-h1', name: 'Aurora Hostel (North)', category: 'Hostel', lat: 28.5484, lng: 77.1961 },
  { id: 'loc-h2', name: 'Pinewood Hostel', category: 'Hostel', lat: 28.5472, lng: 77.1879 },
  { id: 'loc-h3', name: 'Frost Valley Hostel', category: 'Hostel', lat: 28.5419, lng: 77.1895 },
  { id: 'loc-h4', name: 'Maple Residency', category: 'Hostel', lat: 28.5426, lng: 77.1964 },
  { id: 'loc-bus', name: 'Campus Bus Stand', category: 'Transit', lat: 28.5461, lng: 77.1892 },
  { id: 'loc-aud', name: 'Grand Auditorium', category: 'Academic', lat: 28.5449, lng: 77.1938 },
];

export const HOSTELS = [
  'Aurora Hostel (North)',
  'Pinewood Hostel',
  'Frost Valley Hostel',
  'Maple Residency',
  'Cedar Wing Hostel',
  'Silver Oak Hostel',
];

const EARTH_RADIUS_M = 6371000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/** Haversine distance in meters between two WGS84 coordinates */
export function distanceMeters(lat1, lng1, lat2, lng2) {
  if (
    lat1 == null ||
    lng1 == null ||
    lat2 == null ||
    lng2 == null ||
    Number.isNaN(Number(lat1)) ||
    Number.isNaN(Number(lng1)) ||
    Number.isNaN(Number(lat2)) ||
    Number.isNaN(Number(lng2))
  ) {
    return null;
  }
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_M * c);
}

/** Compute route compatibility score (0-100) between two journeys */
export function routeMatchScore(j1, j2) {
  if (!j1 || !j2) return null;
  const startDist = distanceMeters(j1.start_lat, j1.start_lng, j2.start_lat, j2.start_lng);
  const endDist = distanceMeters(j1.end_lat, j1.end_lng, j2.end_lat, j2.end_lng);
  if (startDist == null || endDist == null) return 0;
  const startScore = Math.max(0, 100 - startDist / 12);
  const endScore = Math.max(0, 100 - endDist / 12);
  const sameHostelBonus =
    j1.end_name && j2.end_name && j1.end_name.toLowerCase() === j2.end_name.toLowerCase()
      ? 15
      : 0;
  return Math.min(100, Math.round(startScore * 0.45 + endScore * 0.55 + sameHostelBonus));
}

export function estimateWalkMinutes(distMeters) {
  if (distMeters == null) return null;
  // Average winter walking speed ~75 m/min (~4.5 km/h)
  return Math.max(1, Math.round(distMeters / 75));
}

export function formatDistance(distMeters) {
  if (distMeters == null) return 'Unknown';
  if (distMeters < 1000) return `${distMeters} m`;
  return `${(distMeters / 1000).toFixed(2)} km`;
}

export function findLandmarkByName(name) {
  if (!name) return null;
  const q = name.trim().toLowerCase();
  return CAMPUS_LOCATIONS.find((l) => l.name.toLowerCase() === q) || null;
}

export function generateInviteCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'WB-';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}


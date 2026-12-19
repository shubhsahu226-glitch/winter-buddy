import dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseKey = (
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  ''
).trim();

export const config = {
  port: Number(process.env.PORT || 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'winter-buddy-dev-secret-change-in-production',
  weatherApiKey: (process.env.WEATHER_API_KEY || '').trim(),
  weatherProvider: (process.env.WEATHER_PROVIDER || 'openweather').trim().toLowerCase(),
  googleMapsApiKey: (process.env.GOOGLE_MAPS_API_KEY || '').trim(),
  defaultLat: Number(process.env.DEFAULT_LAT || 28.545),
  defaultLng: Number(process.env.DEFAULT_LNG || 77.1926),
  defaultCity: process.env.DEFAULT_CITY || 'Campus Zone',
  supabaseUrl,
  supabaseKey,
  useSupabase: Boolean(supabaseUrl && supabaseKey),
};


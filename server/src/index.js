import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { config } from './config.js';
import { db, initDatabase } from './db/index.js';
import authRoutes from './routes/auth.js';
import weatherRoutes from './routes/weather.js';
import locationRoutes from './routes/locations.js';
import journeyRoutes from './routes/journeys.js';
import friendRoutes from './routes/friends.js';
import meetRoutes from './routes/meets.js';
import requestRoutes from './routes/requests.js';

const app = express();
const server = http.createServer(app);

const allowedOrigins = config.clientOrigin
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const corsOriginCheck = (origin, callback) => {
  // Allow same-origin / server-to-server / curl requests without Origin header
  if (!origin) return callback(null, true);
  const clean = origin.replace(/\/$/, '');
  if (allowedOrigins.includes('*') || allowedOrigins.includes(clean) || defaultOrigins.includes(clean)) {
    return callback(null, true);
  }
  return callback(new Error(`CORS blocked origin: ${origin}`));
};

const io = new Server(server, {
  cors: {
    origin: corsOriginCheck,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    credentials: true,
  },
});
app.set('io', io);

app.use(
  cors({
    origin: corsOriginCheck,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Health check & runtime mode overview
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'winter-buddy-api',
    databaseMode: db.mode,
    supabaseConfigured: config.useSupabase,
    googleMapsConfigured: Boolean(config.googleMapsApiKey),
    weatherMode: config.weatherApiKey ? 'openweathermap-with-fallback' : 'open-meteo-auto',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/journeys', journeyRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/meets', meetRoutes);
app.use('/api/requests', requestRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[server error]', err);
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

io.on('connection', (socket) => {
  socket.on('location:broadcast', (payload) => {
    socket.broadcast.emit('presence:ping', payload);
  });
});

initDatabase().then((dbStatus) => {
  server.listen(config.port, () => {
    console.log(`\n❄️  Winter Buddy API running at http://localhost:${config.port}`);
    console.log(`   Database mode : ${dbStatus.mode}${dbStatus.reason && dbStatus.supabaseConfigured ? ' (run supabase/schema.sql to activate Supabase)' : ''}`);
    console.log(
      `   Weather mode  : ${
        config.weatherApiKey
          ? 'OpenWeatherMap (with Open-Meteo & winter fallback)'
          : 'Open-Meteo live (add WEATHER_API_KEY in server/.env anytime)'
      }`
    );
    console.log(
      `   Maps/Geocode  : ${
        config.googleMapsApiKey ? 'Google Maps Geocoding API' : 'OpenStreetMap Nominatim (free real-world geocoding)'
      }\n`
    );
  });
});


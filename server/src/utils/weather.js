import { config } from '../config.js';

// In-memory cache so we don't hammer weather providers during campus polling
const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function computeFogRatio({ visibilityMeters = 2000, humidity = 80, condition = '', weatherCode = null }) {
  const text = String(condition || '').toLowerCase();
  // Visibility factor: <= 200m => 100%, >= 6000m => 0%
  const visClamped = Math.max(200, Math.min(6000, Number(visibilityMeters) || 2000));
  const visFactor = Math.round(((6000 - visClamped) / 5800) * 100);

  // Humidity factor adds winter condensation / mist likelihood
  const humFactor = Math.max(0, Math.min(100, Math.round(((Number(humidity) - 45) / 55) * 100)));

  let ratio = Math.round(visFactor * 0.68 + humFactor * 0.32);

  // Boost if the weather provider explicitly flags fog / mist / haze
  const explicitFog =
    text.includes('fog') ||
    text.includes('mist') ||
    text.includes('haze') ||
    text.includes('smoke') ||
    weatherCode === 45 ||
    weatherCode === 48;
  if (explicitFog) {
    ratio = Math.max(ratio, 72);
  }
  return Math.max(4, Math.min(100, ratio));
}

function getFogLabel(fogRatio) {
  if (fogRatio >= 80) return { label: 'Dense Fog', severity: 'high', advice: 'Low visibility! Strongly recommended to walk in a group of 2+ with phone flashlight ready.' };
  if (fogRatio >= 58) return { label: 'Heavy Mist', severity: 'medium', advice: 'Moderate fog on campus lanes. Pair up with a buddy heading toward your hostel.' };
  if (fogRatio >= 35) return { label: 'Light Winter Fog', severity: 'low', advice: 'Crisp winter mist. Stick to well-lit campus paths or invite a friend along.' };
  return { label: 'Clear Winter Night', severity: 'clear', advice: 'Visibility is good, though temperatures are chilly — company still makes the walk warmer!' };
}

function describeOpenMeteoCode(code) {
  const map = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Freezing fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    61: 'Light rain',
    71: 'Light snow',
    73: 'Snowfall',
    75: 'Heavy snow',
    80: 'Rain showers',
  };
  return map[code] || 'Winter mist';
}

async function fetchOpenWeather(lat, lng) {
  const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&appid=${encodeURIComponent(
    config.weatherApiKey
  )}&units=metric`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) {
    throw new Error(`OpenWeatherMap returned ${res.status}`);
  }
  const d = await res.json();
  const visibilityMeters = Number(d.visibility ?? 3000);
  const humidity = Number(d.main?.humidity ?? 75);
  const condition = d.weather?.[0]?.description || 'Winter night';
  const fogRatio = computeFogRatio({ visibilityMeters, humidity, condition });
  const fogMeta = getFogLabel(fogRatio);

  return {
    source: 'openweathermap',
    city: d.name || config.defaultCity,
    lat,
    lng,
    tempC: Math.round((d.main?.temp ?? 8) * 10) / 10,
    feelsLikeC: Math.round((d.main?.feels_like ?? 6) * 10) / 10,
    humidity,
    windKmh: Math.round(((d.wind?.speed ?? 2) * 3.6) * 10) / 10,
    visibilityMeters,
    visibilityKm: Math.round((visibilityMeters / 1000) * 10) / 10,
    condition: condition.charAt(0).toUpperCase() + condition.slice(1),
    fogRatio,
    fogLabel: fogMeta.label,
    fogSeverity: fogMeta.severity,
    safetyAdvice: fogMeta.advice,
    icon: d.weather?.[0]?.icon || '50n',
    usingCustomApiKey: true,
    updatedAt: new Date().toISOString(),
  };
}

async function fetchOpenMeteo(lat, lng) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,visibility`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) {
    throw new Error(`Open-Meteo returned ${res.status}`);
  }
  const d = await res.json();
  const cur = d.current || {};
  const visibilityMeters = Number(cur.visibility ?? 2800);
  const humidity = Number(cur.relative_humidity_2m ?? 78);
  const weatherCode = Number(cur.weather_code ?? 45);
  const condition = describeOpenMeteoCode(weatherCode);
  const fogRatio = computeFogRatio({ visibilityMeters, humidity, condition, weatherCode });
  const fogMeta = getFogLabel(fogRatio);

  return {
    source: 'open-meteo',
    city: config.defaultCity,
    lat,
    lng,
    tempC: Math.round((cur.temperature_2m ?? 9.4) * 10) / 10,
    feelsLikeC: Math.round((cur.apparent_temperature ?? 7.8) * 10) / 10,
    humidity: Math.round(humidity),
    windKmh: Math.round((cur.wind_speed_10m ?? 6.5) * 10) / 10,
    visibilityMeters: Math.round(visibilityMeters),
    visibilityKm: Math.round((visibilityMeters / 1000) * 10) / 10,
    condition,
    fogRatio,
    fogLabel: fogMeta.label,
    fogSeverity: fogMeta.severity,
    safetyAdvice: fogMeta.advice,
    icon: fogRatio >= 55 ? '50n' : '02n',
    usingCustomApiKey: false,
    updatedAt: new Date().toISOString(),
  };
}

function buildFallbackWeather(lat, lng, reason = '') {
  // Subtle time-based variation so it feels alive even offline
  const hour = new Date().getHours();
  const isLateNight = hour >= 20 || hour <= 7;
  const tempC = isLateNight ? 7.2 : 11.4;
  const humidity = isLateNight ? 91 : 78;
  const visibilityMeters = isLateNight ? 680 : 1450;
  const fogRatio = computeFogRatio({
    visibilityMeters,
    humidity,
    condition: isLateNight ? 'Dense Winter Fog' : 'Light Winter Mist',
  });
  const fogMeta = getFogLabel(fogRatio);

  return {
    source: 'winter-fallback',
    note:
      reason ||
      'Live preview mode. Add your WEATHER_API_KEY in server/.env to connect OpenWeatherMap directly.',
    city: config.defaultCity,
    lat,
    lng,
    tempC,
    feelsLikeC: Math.round((tempC - 2.1) * 10) / 10,
    humidity,
    windKmh: isLateNight ? 5.2 : 8.1,
    visibilityMeters,
    visibilityKm: Math.round((visibilityMeters / 1000) * 10) / 10,
    condition: isLateNight ? 'Dense Fog' : 'Winter Mist',
    fogRatio,
    fogLabel: fogMeta.label,
    fogSeverity: fogMeta.severity,
    safetyAdvice: fogMeta.advice,
    icon: '50n',
    usingCustomApiKey: false,
    updatedAt: new Date().toISOString(),
  };
}

export async function getWeatherData(rawLat, rawLng) {
  const lat = Number.isFinite(Number(rawLat)) ? Number(rawLat) : config.defaultLat;
  const lng = Number.isFinite(Number(rawLng)) ? Number(rawLng) : config.defaultLng;
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}:${config.weatherApiKey ? 'owm' : 'auto'}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return hit.data;
  }

  let data;
  // 1. If user uploaded/configured their own OpenWeatherMap API key, prefer it!
  if (config.weatherApiKey) {
    try {
      data = await fetchOpenWeather(lat, lng);
    } catch (err) {
      console.warn('[weather] Custom OpenWeatherMap key failed, trying Open-Meteo:', err.message);
    }
  }

  // 2. Free live Open-Meteo weather API (works without any API key)
  if (!data) {
    try {
      data = await fetchOpenMeteo(lat, lng);
    } catch (err) {
      console.warn('[weather] Open-Meteo unavailable, using winter fallback:', err.message);
      data = buildFallbackWeather(lat, lng);
    }
  }

  cache.set(cacheKey, { ts: Date.now(), data });
  return data;
}


import { useCallback, useEffect, useState } from 'react';
import { CloudFog, Droplets, Eye, RefreshCw, ShieldAlert, Thermometer, Wind } from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { useLocationContext } from '../context/LocationContext.jsx';

export default function WeatherWidget({ compact = false }) {
  const { coords } = useLocationContext();
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadWeather = useCallback(async () => {
    setLoading(true);
    try {
      const qs = coords?.lat != null ? `?lat=${coords.lat}&lng=${coords.lng}` : '';
      const data = await apiFetch(`/weather${qs}`);
      setWeather(data);
    } catch {
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, [coords?.lat, coords?.lng]);

  useEffect(() => {
    loadWeather();
  }, [loadWeather]);

  const fogColor =
    !weather
      ? '#38bdf8'
      : weather.fogRatio >= 75
        ? 'linear-gradient(90deg, #fbbf24 0%, #fb7185 100%)'
        : weather.fogRatio >= 45
          ? 'linear-gradient(90deg, #38bdf8 0%, #fbbf24 100%)'
          : 'linear-gradient(90deg, #34d399 0%, #38bdf8 100%)';

  const badgeClass =
    !weather
      ? 'badge-cyan'
      : weather.fogSeverity === 'high'
        ? 'badge-rose'
        : weather.fogSeverity === 'medium'
          ? 'badge-amber'
          : 'badge-mint';

  return (
    <div className="glass-panel weather-card" id="weather">
      <div className="row-between">
        <div className="row" style={{ gap: 8 }}>
          <span className="badge badge-cyan">
            <CloudFog size={13} /> Live Winter Weather
          </span>
          {weather?.usingCustomApiKey ? (
            <span className="badge badge-mint">OpenWeather Key Active</span>
          ) : (
            <span className="badge">Auto Live Feed</span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-glass btn-sm"
          onClick={loadWeather}
          disabled={loading}
          title="Refresh weather"
        >
          <RefreshCw size={13} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {!weather && loading ? (
        <div className="mt-3 muted">Reading winter atmosphere & fog ratio...</div>
      ) : weather ? (
        <>
          <div className="row-between mt-3" style={{ alignItems: 'flex-end' }}>
            <div>
              <div className="weather-temp">{weather.tempC}°C</div>
              <div className="muted mt-1" style={{ fontSize: '0.9rem' }}>
                {weather.condition} · Feels like {weather.feelsLikeC}°C
              </div>
              <div className="subtle mt-1">
                {weather.city} ({weather.source})
              </div>
            </div>
            <span className={`badge ${badgeClass}`} style={{ fontSize: '0.82rem', padding: '6px 12px' }}>
              {weather.fogLabel}
            </span>
          </div>

          <div className="mt-3">
            <div className="row-between" style={{ fontSize: '0.82rem', marginBottom: 6 }}>
              <span className="muted" style={{ fontWeight: 600 }}>Fog Ratio Index</span>
              <span style={{ fontWeight: 700, color: '#fde68a' }}>{weather.fogRatio}%</span>
            </div>
            <div className="fog-meter-track">
              <div
                className="fog-meter-fill"
                style={{ width: `${weather.fogRatio}%`, background: fogColor }}
              />
            </div>
          </div>

          <div className="weather-metrics">
            <div className="weather-metric-box">
              <div className="subtle row" style={{ gap: 5 }}>
                <Eye size={13} color="#7dd3fc" /> Visibility
              </div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{weather.visibilityKm} km</div>
            </div>
            <div className="weather-metric-box">
              <div className="subtle row" style={{ gap: 5 }}>
                <Droplets size={13} color="#7dd3fc" /> Humidity
              </div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{weather.humidity}%</div>
            </div>
            <div className="weather-metric-box">
              <div className="subtle row" style={{ gap: 5 }}>
                <Wind size={13} color="#7dd3fc" /> Wind
              </div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{weather.windKmh} km/h</div>
            </div>
          </div>

          {!compact && (
            <div className="info-box mt-3 row" style={{ alignItems: 'flex-start', gap: 10 }}>
              <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 2 }} color="#fbbf24" />
              <div>
                <strong>Walk Safety:</strong> {weather.safetyAdvice}
              </div>
            </div>
          )}

          {weather.note && (
            <div className="subtle mt-2 row" style={{ gap: 6 }}>
              <Thermometer size={12} /> {weather.note}
            </div>
          )}
        </>
      ) : (
        <div className="mt-3 muted">Weather service is temporarily unavailable.</div>
      )}
    </div>
  );
}

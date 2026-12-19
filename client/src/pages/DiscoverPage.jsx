import { useCallback, useEffect, useState } from 'react';
import { Crosshair, Search, Send, UserPlus, Check, Compass, Route, Clock } from 'lucide-react';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { useLocationCtx } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getInitials, timeAgo } from '../lib/geo.js';
import CampusMap from '../components/CampusMap.jsx';

export default function DiscoverPage() {
  const { coords, presets, permission, locating, requestLocationPermission, setManualLocation } = useLocationCtx();
  const { showToast } = useToast();

  const [scope, setScope] = useState('all'); // all | active | friends | new
  const [radius, setRadius] = useState(''); // meters or empty for all
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [myJourney, setMyJourney] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadNearest = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        lat: String(coords.lat),
        lng: String(coords.lng),
        scope,
      });
      if (radius) qs.set('radius', radius);
      const data = await api.get(`/journeys/nearest?${qs.toString()}`);
      setResults(data.results || []);
      setMyJourney(data.myJourney || null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [coords.lat, coords.lng, scope, radius, showToast]);

  useEffect(() => {
    loadNearest();
  }, [loadNearest]);

  useEffect(() => {
    const socket = getSocket();
    socket.on('journey:update', loadNearest);
    socket.on('presence:update', loadNearest);
    socket.on('friends:update', loadNearest);
    return () => {
      socket.off('journey:update', loadNearest);
      socket.off('presence:update', loadNearest);
      socket.off('friends:update', loadNearest);
    };
  }, [loadNearest]);

  const handleGPS = async () => {
    const res = await requestLocationPermission();
    if (res.ok) showToast('Updated your live GPS coordinates!', 'success');
    else showToast(res.reason || 'Location permission unavailable.', 'error');
  };

  const handleAddFriend = async (userId, name) => {
    try {
      await api.post('/friends/request', { userId });
      showToast(`Friend request sent to ${name}!`, 'success');
      loadNearest();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleWalkInvite = async (item) => {
    try {
      await api.post('/requests/walk', {
        toUserId: item.user.id,
        journeyId: item.activeJourney?.id || null,
        message: item.activeJourney
          ? `Hey ${item.user.name.split(' ')[0]}! I saw you're heading to ${item.activeJourney.end_name}. Walk together?`
          : `Hey ${item.user.name.split(' ')[0]}! Want to team up for the walk back to hostel?`,
      });
      showToast(`Walk invite sent to ${item.user.name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const filtered = results.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.user.name.toLowerCase().includes(q) ||
      (item.user.hostel || '').toLowerCase().includes(q) ||
      (item.activeJourney?.end_name || '').toLowerCase().includes(q) ||
      (item.activeJourney?.start_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-container stack-lg">
      <div className="row-between">
        <div>
          <span className="glass-pill pill-ice" style={{ marginBottom: 8 }}>
            <Compass size={13} /> Location-Powered Discovery
          </span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)' }}>Nearest Friends & People Walking Alone</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Find campus students close to your current spot or sharing the same hostel route.
          </p>
        </div>

        <button className="btn btn-primary btn-sm" onClick={handleGPS} disabled={locating}>
          <Crosshair size={15} />
          {locating ? 'Getting GPS...' : permission === 'granted' ? 'Refresh GPS' : 'Enable Location Permission'}
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="glass-panel stack-md" style={{ padding: 18 }}>
        <div className="row-between">
          <div className="tab-bar">
            {[
              { id: 'all', label: 'Everyone' },
              { id: 'active', label: 'Walking Alone' },
              { id: 'friends', label: 'My Friends' },
              { id: 'new', label: 'New People' },
            ].map((t) => (
              <button
                key={t.id}
                className={`tab-btn ${scope === t.id ? 'active' : ''}`}
                onClick={() => setScope(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="row-wrap">
            <div style={{ position: 'relative', minWidth: 210 }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="glass-input"
                style={{ paddingLeft: 36, paddingTop: 8, paddingBottom: 8 }}
                placeholder="Search name or hostel..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="glass-select"
              style={{ width: 155, paddingTop: 8, paddingBottom: 8 }}
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            >
              <option value="">Any distance</option>
              <option value="250">Within 250 m</option>
              <option value="500">Within 500 m</option>
              <option value="1000">Within 1 km</option>
            </select>

            <select
              className="glass-select"
              style={{ width: 195, paddingTop: 8, paddingBottom: 8 }}
              value=""
              onChange={(e) => {
                const p = presets.find((l) => l.id === e.target.value);
                if (p) {
                  setManualLocation(p.lat, p.lng, p.name);
                  showToast(`Switched campus pin to ${p.name}`, 'info');
                }
              }}
            >
              <option value="">Jump to campus spot...</option>
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <CampusMap
          center={[coords.lat, coords.lng]}
          height={290}
          myPosition={coords}
          walkers={filtered}
          activeRoute={
            myJourney
              ? {
                  start: { lat: myJourney.start_lat, lng: myJourney.start_lng, name: myJourney.start_name },
                  end: { lat: myJourney.end_lat, lng: myJourney.end_lng, name: myJourney.end_name },
                }
              : null
          }
        />
      </div>

      {/* Results Grid */}
      {loading && filtered.length === 0 ? (
        <div className="glass-card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
          Scanning nearby campus walkers...
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
          No students match the selected filter right now. Try expanding the distance or switching tabs.
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map((item) => (
            <div key={item.user.id} className="glass-card glass-card-interactive stack-sm" style={{ padding: 20 }}>
              <div className="row-between">
                <div className="row" style={{ gap: 11 }}>
                  <span
                    className="avatar"
                    style={{ width: 44, height: 44, fontSize: '0.9rem', background: item.user.avatar_color }}
                  >
                    {getInitials(item.user.name)}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{item.user.name}</div>
                    <div style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>
                      {item.user.year} · {item.user.hostel}
                    </div>
                  </div>
                </div>
                <span className={`glass-pill ${item.isFriend ? 'pill-mint' : 'pill-aurora'}`}>
                  {item.isFriend ? 'Friend' : 'New'}
                </span>
              </div>

              <div className="row-wrap">
                <span className="glass-pill pill-ice">
                  {item.distanceLabel} away
                  {item.walkMinutesAway != null ? ` (~${item.walkMinutesAway} min)` : ''}
                </span>
                {item.isWalkingAlone && (
                  <span className="glass-pill pill-warm">
                    <span className="pulse-dot" style={{ width: 7, height: 7 }} /> Walking Alone
                  </span>
                )}
                {item.routeMatchScore != null && item.routeMatchScore > 0 && (
                  <span className="glass-pill pill-mint">{item.routeMatchScore}% Match</span>
                )}
              </div>

              {item.activeJourney ? (
                <div className="glass-subcard stack-sm" style={{ padding: '10px 12px', gap: 4 }}>
                  <div className="row" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                    <Route size={14} color="#38bdf8" />
                    <span>
                      {item.activeJourney.start_name} → {item.activeJourney.end_name}
                    </span>
                  </div>
                  {item.activeJourney.note && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      “{item.activeJourney.note}”
                    </p>
                  )}
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    <Clock size={11} style={{ verticalAlign: -2, marginRight: 4 }} />
                    Started {timeAgo(item.activeJourney.started_at)} · {item.activeJourney.pace} pace
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  {item.user.roaming_note || item.user.bio || 'No active route posted yet.'}
                </p>
              )}

              <div className="row-wrap" style={{ marginTop: 4 }}>
                <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => handleWalkInvite(item)}>
                  <Send size={14} /> Walk Together
                </button>
                {!item.isFriend && item.friendshipStatus === 'none' && (
                  <button
                    className="btn btn-glass btn-sm"
                    onClick={() => handleAddFriend(item.user.id, item.user.name)}
                  >
                    <UserPlus size={14} /> Add Friend
                  </button>
                )}
                {item.friendshipStatus === 'pending' && (
                  <span className="glass-pill">
                    <Check size={12} /> {item.friendshipDirection === 'outgoing' ? 'Pending' : 'Requested You'}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

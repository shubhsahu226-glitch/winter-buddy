import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Crosshair,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  Radio,
  Route,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import CampusMap from '../components/CampusMap.jsx';
import WeatherWidget from '../components/WeatherWidget.jsx';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocationCtx } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { formatTimeShort, getInitials, timeAgo } from '../lib/geo.js';

export default function DashboardPage() {
  const { user, updateProfile } = useAuth();
  const {
    coords,
    presets,
    permission,
    locating,
    requestLocationPermission,
    setManualLocation,
    reverseGeocode,
    searchPlaces,
  } = useLocationCtx();
  const { showToast } = useToast();

  // Dashboard active tab: requests | public | friends | map
  const [activeTab, setActiveTab] = useState('requests');

  // Feed state
  const [feed, setFeed] = useState({
    myActiveJourney: null,
    offers: [],
    matchedBuddy: null,
    joinedJourneyMatch: null,
    friendJourneys: [],
    publicAreaJourneys: [],
    connectedFriendCount: 0,
  });
  const [friendsData, setFriendsData] = useState({
    friends: [],
    roamingFriends: [],
    incomingRequests: [],
    outgoingRequests: [],
    suggestions: [],
  });
  const [meets, setMeets] = useState([]);

  // Step 1 Journey Form
  const [startName, setStartName] = useState('Central Library');
  const [startLat, setStartLat] = useState(28.5456);
  const [startLng, setStartLng] = useState(77.1912);
  const [endName, setEndName] = useState(user?.hostel || 'Aurora Hostel (North)');
  const [endLat, setEndLat] = useState(28.5484);
  const [endLng, setEndLng] = useState(77.1961);
  const [privacy, setPrivacy] = useState('public'); // 'public' | 'private'
  const [comfortFilter, setComfortFilter] = useState('any'); // 'any' | 'same_hostel' | 'women_only'
  const [pace, setPace] = useState('normal');
  const [note, setNote] = useState('');
  const [pickMode, setPickMode] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Public area filter
  const [publicFilter, setPublicFilter] = useState('all'); // all | same_hostel | women_only
  const [friendSearch, setFriendSearch] = useState('');

  // Free OpenStreetMap place search for Step 1
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeTarget, setPlaceTarget] = useState('start');
  const [placeResults, setPlaceResults] = useState([]);

  // Chat modal
  const [chatUser, setChatUser] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatDraft, setChatDraft] = useState('');

  // SOS confirmation state
  const [sosOpen, setSosOpen] = useState(false);
  const [sosSending, setSosSending] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ lat: String(coords.lat), lng: String(coords.lng) });
      const fQs = new URLSearchParams({ lat: String(coords.lat), lng: String(coords.lng) });
      if (friendSearch.trim()) fQs.set('search', friendSearch.trim());

      const [feedRes, frRes, mRes] = await Promise.all([
        api.get(`/journeys/feed?${qs.toString()}`),
        api.get(`/friends?${fQs.toString()}`),
        api.get(`/meets?${qs.toString()}`),
      ]);
      setFeed(feedRes);
      setFriendsData(frRes);
      setMeets(mRes.meets || []);
    } catch {
      // Ignore transient errors
    }
  }, [coords.lat, coords.lng, friendSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Real-time Socket.IO events (offers, confirm match, safe arrival, SOS, friends)
  useEffect(() => {
    const socket = getSocket();
    const reload = () => loadAll();
    const onOffer = (p) => {
      if (p?.ownerId === user?.id) {
        showToast(`${p.fromUser?.name || 'Someone'} accepted your journey request! Confirm them above.`, 'success');
      }
      loadAll();
    };
    const onMatched = (p) => {
      if (p?.buddyId === user?.id) {
        showToast('You were confirmed as the walking buddy! Open chat to coordinate.', 'success');
      }
      loadAll();
    };
    const onArrived = (p) => {
      if (p?.user?.id !== user?.id) {
        showToast(`${p.user?.name || 'A friend'} reached ${p.destination} safely!`, 'success');
      }
      loadAll();
    };
    const onSos = (p) => {
      if (p?.friendIds?.includes(user?.id)) {
        showToast(`🚨 SOS ALERT from ${p.fromUser?.name} near ${p.locationLabel}! Check Messages.`, 'error');
      }
    };

    socket.on('journey:update', reload);
    socket.on('journey:offer', onOffer);
    socket.on('journey:matched', onMatched);
    socket.on('safety:arrived', onArrived);
    socket.on('safety:sos', onSos);
    socket.on('friends:update', reload);
    socket.on('presence:update', reload);
    return () => {
      socket.off('journey:update', reload);
      socket.off('journey:offer', onOffer);
      socket.off('journey:matched', onMatched);
      socket.off('safety:arrived', onArrived);
      socket.off('safety:sos', onSos);
      socket.off('friends:update', reload);
      socket.off('presence:update', reload);
    };
  }, [loadAll, showToast, user?.id]);

  // Journey helpers
  const applyPreset = (type, name) => {
    const p = presets.find((l) => l.name === name);
    if (type === 'start') {
      setStartName(name);
      if (p) {
        setStartLat(p.lat);
        setStartLng(p.lng);
      }
    } else {
      setEndName(name);
      if (p) {
        setEndLat(p.lat);
        setEndLng(p.lng);
      }
    }
  };

  const handleUseGPS = async () => {
    const res = await requestLocationPermission();
    if (res.ok) {
      setStartLat(res.coords.lat);
      setStartLng(res.coords.lng);
      setStartName(res.coords.label || 'Live GPS Location');
      showToast(`Live GPS locked: ${res.coords.label}`, 'success');
    } else {
      showToast(res.reason || 'GPS unavailable. Click a pin on the map instead.', 'error');
    }
  };

  const handleMapClick = async (lat, lng) => {
    if (!pickMode) return;
    const nLat = Number(lat.toFixed(6));
    const nLng = Number(lng.toFixed(6));
    const geo = await reverseGeocode(nLat, nLng);
    const placeName = geo.label || `Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    if (pickMode === 'start') {
      setStartLat(nLat);
      setStartLng(nLng);
      setStartName(placeName);
      await setManualLocation(nLat, nLng, placeName);
      showToast(`Start pinned: ${placeName}`, 'info');
    } else {
      setEndLat(nLat);
      setEndLng(nLng);
      setEndName(placeName);
      showToast(`Destination pinned: ${placeName}`, 'info');
    }
    setPickMode(null);
  };

  const handlePlaceSearch = async (e) => {
    e.preventDefault();
    if (placeQuery.trim().length < 2) return;
    const results = await searchPlaces(placeQuery, coords.lat, coords.lng);
    setPlaceResults(results);
    if (results.length === 0) showToast('No places found for that search.', 'info');
  };

  const selectSearchedPlace = (item) => {
    if (placeTarget === 'start') {
      setStartName(item.name);
      setStartLat(item.lat);
      setStartLng(item.lng);
      showToast(`Start set to ${item.name}`, 'success');
    } else {
      setEndName(item.name);
      setEndLat(item.lat);
      setEndLng(item.lng);
      showToast(`End set to ${item.name}`, 'success');
    }
    setPlaceResults([]);
    setPlaceQuery('');
  };

  const handleStartJourney = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/journeys', {
        start_name: startName,
        start_lat: startLat,
        start_lng: startLng,
        end_name: endName,
        end_lat: endLat,
        end_lng: endLng,
        visibility: privacy,
        comfort_filter: comfortFilter,
        pace,
        note,
      });
      showToast(
        privacy === 'private'
          ? 'Private journey live! Visible ONLY to your connected Friends.'
          : 'Public journey live! Visible to Friends & Public Area.',
        'success'
      );
      setNote('');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptJourneyRequest = async (card) => {
    try {
      await api.post(`/journeys/${card.journey.id}/accept`, {
        message: `Hey ${card.owner.name.split(' ')[0]}! I'm near ${coords.label} and happy to walk to ${card.journey.end_name} with you.`,
      });
      showToast(`Accepted ${card.owner.name}'s request! Waiting for them to confirm.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleConfirmBuddy = async (offer) => {
    if (!feed.myActiveJourney) return;
    try {
      await api.post(`/journeys/${feed.myActiveJourney.id}/confirm`, {
        requestId: offer.requestId,
      });
      showToast(`Confirmed ${offer.user.name} as your walking buddy!`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSafeArrival = async () => {
    if (!feed.myActiveJourney) return;
    try {
      await api.post(`/journeys/${feed.myActiveJourney.id}/safe-arrival`);
      showToast(`Marked safe arrival at ${feed.myActiveJourney.end_name}! Friends notified.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelJourney = async () => {
    if (!feed.myActiveJourney) return;
    try {
      await api.patch(`/journeys/${feed.myActiveJourney.id}/status`, { status: 'cancelled' });
      showToast('Journey cancelled.', 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleRoaming = async () => {
    try {
      await updateProfile({ is_roaming: !user?.is_roaming });
      showToast(!user?.is_roaming ? 'Now visible as Roaming Alone.' : 'Roaming status hidden.', 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Friend actions right inside Dashboard
  const sendFriendRequest = async (userId, name) => {
    try {
      await api.post('/friends/request', { userId });
      showToast(`Friend request sent to ${name}!`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const respondFriendRequest = async (friendshipId, action) => {
    try {
      await api.patch(`/friends/${friendshipId}`, { action });
      showToast(action === 'accept' ? 'Friend connected!' : 'Request declined.', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const removeFriend = async (friendshipId, name) => {
    try {
      await api.delete(`/friends/${friendshipId}`);
      showToast(`Removed ${name} from Friends.`, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const inviteFriendToJourney = async (friend) => {
    try {
      await api.post('/requests/walk', {
        toUserId: friend.user.id,
        journeyId: feed.myActiveJourney?.id || null,
        message: feed.myActiveJourney
          ? `Hey ${friend.user.name.split(' ')[0]}! Walking from ${feed.myActiveJourney.start_name} to ${feed.myActiveJourney.end_name}. Join me?`
          : `Hey ${friend.user.name.split(' ')[0]}! Want to walk back to hostel together?`,
      });
      showToast(`Invited ${friend.user.name} to walk together!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Direct Chat Modal
  const openChat = async (targetUser) => {
    setChatUser(targetUser);
    try {
      const res = await api.get(`/requests/messages/direct/${targetUser.id}`);
      setChatMessages(res.messages || []);
    } catch {
      setChatMessages([]);
    }
  };

  useEffect(() => {
    if (!chatUser || !user) return;
    const socket = getSocket();
    const roomId = [String(user.id), String(chatUser.id)].sort().join('__');
    const handler = (msg) => {
      if (msg.room_type === 'direct' && msg.room_id === roomId) {
        setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    socket.on('chat:message', handler);
    return () => socket.off('chat:message', handler);
  }, [chatUser, user]);

  const sendChat = async (e) => {
    e.preventDefault();
    if (!chatDraft.trim() || !chatUser) return;
    try {
      const res = await api.post(`/requests/messages/direct/${chatUser.id}`, {
        content: chatDraft.trim(),
      });
      setChatMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setChatDraft('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Emergency SOS
  const triggerSOS = async () => {
    setSosSending(true);
    try {
      const res = await api.post('/journeys/sos', {
        lat: coords.lat,
        lng: coords.lng,
        locationLabel: coords.label || 'Campus Zone',
      });
      showToast(`SOS alert sent to ${res.notifiedCount} connected friend(s) with live GPS!`, 'error');
      setSosOpen(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSosSending(false);
    }
  };

  const myJ = feed.myActiveJourney;
  const previewRoute = myJ
    ? {
        start: { lat: myJ.start_lat, lng: myJ.start_lng, name: myJ.start_name },
        end: { lat: myJ.end_lat, lng: myJ.end_lng, name: myJ.end_name },
      }
    : {
        start: { lat: startLat, lng: startLng, name: startName },
        end: { lat: endLat, lng: endLng, name: endName },
      };

  const filteredPublicJourneys = feed.publicAreaJourneys.filter((c) => {
    if (publicFilter === 'same_hostel') return c.sameHostel;
    if (publicFilter === 'women_only') return c.journey.comfortFilter === 'women_only';
    return true;
  });

  const allIncomingRequestsCount =
    feed.friendJourneys.length + feed.publicAreaJourneys.length;

  const renderJourneyRequestCard = (card) => (
    <div key={card.journey.id} className="min-feature-card stack-sm" style={{ padding: 20 }}>
      <div className="row-between">
        <div className="row" style={{ gap: 10 }}>
          <span
            className="wb-avatar"
            style={{ background: card.owner.avatar_color || '#38bdf8' }}
          >
            {getInitials(card.owner.name)}
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{card.owner.name}</div>
            <div className="subtle">
              {card.owner.hostel} · {card.distanceLabel} away
            </div>
          </div>
        </div>

        <div className="row" style={{ gap: 6 }}>
          <span className={`badge ${card.isFriend ? 'badge-mint' : 'badge-cyan'}`}>
            {card.isFriend ? 'Friend' : 'Public Area'}
          </span>
          <span className={`badge ${card.journey.privacyLabel === 'private' ? 'badge-rose' : 'badge-amber'}`}>
            {card.journey.privacyLabel === 'private' ? <Lock size={10} /> : <Globe size={10} />}
            {card.journey.privacyLabel}
          </span>
        </div>
      </div>

      <div className="glass-card" style={{ padding: '11px 14px' }}>
        <div className="row" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
          <Route size={14} color="#7dd3fc" />
          <span>
            {card.journey.start_name} → {card.journey.end_name}
          </span>
        </div>
        <div className="row wrap mt-1" style={{ gap: 6 }}>
          <span className="subtle">{card.journey.pace} pace</span>
          <span className="subtle">· ~{card.journey.estimatedMinutes} min walk</span>
          {card.routeMatchScore != null && (
            <span className="badge badge-mint" style={{ fontSize: '0.7rem' }}>
              {card.routeMatchScore}% route match
            </span>
          )}
          {card.journey.comfortFilter === 'women_only' && (
            <span className="badge badge-violet" style={{ fontSize: '0.7rem' }}>Women-only</span>
          )}
          {card.sameHostel && (
            <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>Same hostel</span>
          )}
        </div>
        {card.journey.note && (
          <p className="muted mt-1" style={{ fontSize: '0.82rem' }}>“{card.journey.note}”</p>
        )}
      </div>

      <div className="row wrap" style={{ marginTop: 2 }}>
        {card.myOfferStatus === 'pending' && (
          <span className="badge badge-amber" style={{ padding: '7px 12px' }}>
            <Check size={13} /> Accepted — Waiting for {card.owner.name.split(' ')[0]} to Confirm
          </span>
        )}
        {card.myOfferStatus === 'accepted' && (
          <button type="button" className="btn btn-mint btn-sm" onClick={() => openChat(card.owner)}>
            <MessageCircle size={14} /> Confirmed! Open Chat
          </button>
        )}
        {card.myOfferStatus === 'declined' && (
          <span className="badge">Sender picked another buddy</span>
        )}
        {!card.myOfferStatus && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ flex: 1 }}
            onClick={() => handleAcceptJourneyRequest(card)}
          >
            <CheckCircle2 size={14} /> Accept Request
          </button>
        )}

        {!card.isFriend && card.friendshipStatus === 'none' && (
          <button
            type="button"
            className="btn btn-glass btn-sm"
            onClick={() => sendFriendRequest(card.owner.id, card.owner.name)}
          >
            <UserPlus size={14} /> Add Friend
          </button>
        )}
        {!card.isFriend && card.friendshipStatus === 'pending' && (
          <span className="badge">Friend Req Pending</span>
        )}
      </div>
    </div>
  );

  return (
    <div className="wb-main stack" style={{ maxWidth: 1200 }}>
      {/* Top Bar */}
      <div className="row-between">
        <div>
          <span className="min-eyebrow">Dashboard · Guided Flow</span>
          <h1 style={{ fontSize: 'clamp(1.65rem, 3vw, 2.2rem)', marginTop: 4 }}>
            Stay warm, <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="muted" style={{ fontSize: '0.9rem' }}>
            {user?.hostel} · {feed.connectedFriendCount} connected friend(s) · Pin: {coords.label}
          </p>
        </div>

        <div className="row wrap">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setSosOpen(true)}
          >
            <ShieldAlert size={15} /> Emergency SOS
          </button>
          <button
            type="button"
            className={`btn btn-sm ${user?.is_roaming ? 'btn-lantern' : 'btn-glass'}`}
            onClick={handleToggleRoaming}
          >
            <Radio size={14} /> {user?.is_roaming ? 'Roaming: ON' : 'Go Roaming'}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleUseGPS} disabled={locating}>
            <Crosshair size={14} /> {locating ? 'Locating...' : permission === 'granted' ? 'Update GPS' : 'Use GPS'}
          </button>
        </div>
      </div>

      {/* Confirmed as Responder Banner (when someone picked YOU!) */}
      {feed.joinedJourneyMatch && (
        <div
          className="glass-panel panel-pad row-between"
          style={{ borderColor: 'rgba(52, 211, 153, 0.48)', background: 'rgba(16, 46, 42, 0.55)' }}
        >
          <div className="row" style={{ gap: 12 }}>
            <CheckCircle2 size={24} color="#34d399" />
            <div>
              <strong>{feed.joinedJourneyMatch.owner?.name} confirmed you as their walking buddy!</strong>
              <div className="subtle">
                Route: {feed.joinedJourneyMatch.journey?.start_name} → {feed.joinedJourneyMatch.journey?.end_name}
              </div>
            </div>
          </div>
          <div className="row">
            <button
              type="button"
              className="btn btn-mint btn-sm"
              onClick={() => openChat(feed.joinedJourneyMatch.owner)}
            >
              <MessageCircle size={14} /> Open Buddy Chat
            </button>
            {!feed.joinedJourneyMatch.isFriend && (
              <button
                type="button"
                className="btn btn-glass btn-sm"
                onClick={() =>
                  sendFriendRequest(feed.joinedJourneyMatch.owner.id, feed.joinedJourneyMatch.owner.name)
                }
              >
                <UserPlus size={14} /> Add Friend
              </button>
            )}
          </div>
        </div>
      )}

      {/* GUIDED STEP 1: Upload Start & End Journey OR Manage Active Journey */}
      {!myJ ? (
        <section className="glass-panel panel-pad">
          <div className="row-between" style={{ marginBottom: 16 }}>
            <div>
              <span className="badge badge-cyan" style={{ marginBottom: 6 }}>STEP 1 OF 3</span>
              <h2 style={{ fontSize: '1.35rem' }}>Upload Your Start & End Location</h2>
              <p className="subtle mt-1">
                Nearest people will see your request and tap Accept. You pick and confirm your final buddy.
              </p>
            </div>
            <div className="row wrap">
              <button
                type="button"
                className={`btn btn-sm ${privacy === 'public' ? 'btn-primary' : 'btn-glass'}`}
                onClick={() => setPrivacy('public')}
              >
                <Globe size={14} /> Public Journey
              </button>
              <button
                type="button"
                className={`btn btn-sm ${privacy === 'private' ? 'btn-danger' : 'btn-glass'}`}
                onClick={() => setPrivacy('private')}
              >
                <Lock size={14} /> Private (Friends Only)
              </button>
            </div>
          </div>

          <form onSubmit={handleStartJourney} className="form-grid">
            <div className="form-row-2">
              <div>
                <label className="field-label">
                  <span>Start Point</span>
                  <button
                    type="button"
                    className="btn btn-glass btn-sm"
                    style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                    onClick={() => setPickMode(pickMode === 'start' ? null : 'start')}
                  >
                    {pickMode === 'start' ? 'Click map...' : 'Pin on Map'}
                  </button>
                </label>
                <input
                  className="glass-input"
                  list="wb-presets"
                  value={startName}
                  onChange={(e) => applyPreset('start', e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="field-label">
                  <span>Destination Hostel</span>
                  <button
                    type="button"
                    className="btn btn-glass btn-sm"
                    style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                    onClick={() => setPickMode(pickMode === 'end' ? null : 'end')}
                  >
                    {pickMode === 'end' ? 'Click map...' : 'Pin on Map'}
                  </button>
                </label>
                <input
                  className="glass-input"
                  list="wb-presets"
                  value={endName}
                  onChange={(e) => applyPreset('end', e.target.value)}
                  required
                />
              </div>
            </div>

            <datalist id="wb-presets">
              {presets.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>

            <div className="grid-3">
              <div>
                <label className="field-label">Comfort Filter</label>
                <select
                  className="glass-select"
                  value={comfortFilter}
                  onChange={(e) => setComfortFilter(e.target.value)}
                >
                  <option value="any">Anyone welcome</option>
                  <option value="same_hostel">Same hostel preferred</option>
                  <option value="women_only">Women-only walk</option>
                </select>
              </div>
              <div>
                <label className="field-label">Walking Pace</label>
                <select className="glass-select" value={pace} onChange={(e) => setPace(e.target.value)}>
                  <option value="relaxed">Relaxed</option>
                  <option value="normal">Normal</option>
                  <option value="brisk">Brisk</option>
                </select>
              </div>
              <div>
                <label className="field-label">Note (Optional)</label>
                <input
                  className="glass-input"
                  placeholder="e.g., Leaving in 10 mins, have torch"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            <div className="row-between">
              <span className="subtle">
                {privacy === 'private'
                  ? '🔒 Visible ONLY to your connected Friends.'
                  : '🌍 Visible to Friends AND new students in the Public Area.'}
              </span>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Send size={15} /> {submitting ? 'Publishing...' : 'Publish Journey Request'}
              </button>
            </div>
          </form>

          {/* Compact free OpenStreetMap place search */}
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(186,230,253,0.1)' }}>
            <form onSubmit={handlePlaceSearch} className="row wrap" style={{ gap: 8 }}>
              <select
                className="glass-select"
                style={{ width: 140, padding: '7px 10px', fontSize: '0.8rem' }}
                value={placeTarget}
                onChange={(e) => setPlaceTarget(e.target.value)}
              >
                <option value="start">Search Start</option>
                <option value="end">Search End</option>
              </select>
              <input
                className="glass-input"
                style={{ flex: 1, minWidth: 200, padding: '7px 12px', fontSize: '0.84rem' }}
                placeholder="Search any real place via OpenStreetMap (free)..."
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-glass btn-sm">
                <Search size={13} /> Search
              </button>
            </form>
            {placeResults.length > 0 && (
              <div className="stack-sm mt-2">
                {placeResults.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="demo-chip"
                    onClick={() => selectSearchedPlace(r)}
                  >
                    <div>
                      <strong style={{ fontSize: '0.85rem' }}>{r.name}</strong>
                      <div className="subtle">{r.address}</div>
                    </div>
                    <span className="badge badge-cyan">Select</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {pickMode && (
            <div className="mt-3">
              <div className="info-box mb-2" style={{ marginBottom: 8 }}>
                Click anywhere on the map below to set your <strong>{pickMode.toUpperCase()}</strong> point.
              </div>
              <CampusMap
                center={[coords.lat, coords.lng]}
                myPosition={coords}
                activeRoute={previewRoute}
                pickMode={pickMode}
                onMapClick={handleMapClick}
                height={260}
              />
            </div>
          )}
        </section>
      ) : (
        /* ACTIVE / MATCHED JOURNEY + ACCEPTANCE CONFIRMATION PANEL */
        <section
          className="glass-panel panel-pad stack"
          style={{ borderColor: myJ.status === 'matched' ? 'rgba(52,211,153,0.45)' : 'rgba(56,189,248,0.4)' }}
        >
          <div className="row-between">
            <div>
              <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                <span className={`badge ${myJ.status === 'matched' ? 'badge-mint' : 'badge-amber'}`}>
                  {myJ.status === 'matched' ? 'MATCHED & READY' : 'WAITING FOR ACCEPTANCES'}
                </span>
                <span className={`badge ${myJ.privacyLabel === 'private' ? 'badge-rose' : 'badge-cyan'}`}>
                  {myJ.privacyLabel === 'private' ? <Lock size={11} /> : <Globe size={11} />}
                  {myJ.privacyLabel === 'private' ? 'Private (Friends Only)' : 'Public'}
                </span>
                {myJ.comfortFilter === 'women_only' && <span className="badge badge-violet">Women-only</span>}
                {myJ.comfortFilter === 'same_hostel' && <span className="badge badge-cyan">Same hostel</span>}
              </div>
              <h2 style={{ fontSize: '1.35rem' }}>
                {myJ.start_name} → {myJ.end_name}
              </h2>
              <div className="subtle mt-1">
                {myJ.routeDistanceLabel} · ~{myJ.estimatedMinutes} min · {myJ.pace} pace
                {myJ.note ? ` · “${myJ.note}”` : ''}
              </div>
            </div>

            <div className="row wrap">
              <button type="button" className="btn btn-mint btn-sm" onClick={handleSafeArrival}>
                <ShieldCheck size={15} /> Reached Hostel Safely
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleCancelJourney}>
                Cancel
              </button>
            </div>
          </div>

          {/* Step 3: Sender picks ONE person from everyone who accepted */}
          {myJ.status === 'matched' && feed.matchedBuddy ? (
            <div className="glass-card card-pad row-between wrap" style={{ borderColor: 'rgba(52,211,153,0.4)' }}>
              <div className="row">
                <span
                  className="wb-avatar"
                  style={{ background: feed.matchedBuddy.user.avatar_color || '#34d399' }}
                >
                  {getInitials(feed.matchedBuddy.user.name)}
                </span>
                <div>
                  <div style={{ fontWeight: 700 }}>
                    Confirmed Buddy: {feed.matchedBuddy.user.name}
                  </div>
                  <div className="subtle">
                    {feed.matchedBuddy.user.hostel} · {feed.matchedBuddy.isFriend ? 'Connected Friend' : 'New Buddy'}
                  </div>
                </div>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openChat(feed.matchedBuddy.user)}
                >
                  <MessageCircle size={14} /> Buddy Chat
                </button>
                {!feed.matchedBuddy.isFriend && (
                  <button
                    type="button"
                    className="btn btn-glass btn-sm"
                    onClick={() => sendFriendRequest(feed.matchedBuddy.user.id, feed.matchedBuddy.user.name)}
                  >
                    <UserPlus size={14} /> Add as Friend
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="stack-sm">
              <div className="row-between">
                <h3 style={{ fontSize: '1.02rem' }}>
                  People Who Accepted Your Request ({feed.offers.length})
                </h3>
                <span className="subtle">Pick & confirm one buddy to lock your walk</span>
              </div>

              {feed.offers.length === 0 ? (
                <div className="info-box">
                  Waiting for nearest {myJ.privacyLabel === 'private' ? 'friends' : 'friends or public-area students'} to click <strong>Accept Request</strong>...
                </div>
              ) : (
                <div className="grid-2">
                  {feed.offers.map((offer) => (
                    <div key={offer.requestId} className="glass-card card-pad stack-sm">
                      <div className="row-between">
                        <div className="row">
                          <span
                            className="wb-avatar wb-avatar-sm"
                            style={{ background: offer.user.avatar_color || '#38bdf8' }}
                          >
                            {getInitials(offer.user.name)}
                          </span>
                          <div>
                            <strong>{offer.user.name}</strong>
                            <div className="subtle">
                              {offer.user.hostel} · {offer.distanceLabel} away
                            </div>
                          </div>
                        </div>
                        <span className={`badge ${offer.isFriend ? 'badge-mint' : 'badge-cyan'}`}>
                          {offer.isFriend ? 'Friend' : 'New'}
                        </span>
                      </div>
                      <p className="muted" style={{ fontSize: '0.82rem' }}>
                        “{offer.message}”
                      </p>
                      <button
                        type="button"
                        className="btn btn-mint btn-sm"
                        onClick={() => handleConfirmBuddy(offer)}
                      >
                        <CheckCircle2 size={14} /> Confirm {offer.user.name.split(' ')[0]} as Buddy
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* EMBEDDED TAB BAR: Requests | Public Area | My Friends | Map & Weather */}
      <div className="tab-row">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'requests' ? 'active' : ''}`}
          onClick={() => setActiveTab('requests')}
        >
          Requests Near You ({allIncomingRequestsCount})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'public' ? 'active' : ''}`}
          onClick={() => setActiveTab('public')}
        >
          Public Area ({feed.publicAreaJourneys.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'friends' ? 'active' : ''}`}
          onClick={() => setActiveTab('friends')}
        >
          My Friends ({friendsData.friends.length})
          {friendsData.incomingRequests.length > 0 && ` · +${friendsData.incomingRequests.length} req`}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => setActiveTab('map')}
        >
          Live Map & Weather
        </button>
      </div>

      {/* TAB 1: Requests Near You (Friends first, then Public Area) */}
      {activeTab === 'requests' && (
        <div className="stack">
          <div>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.15rem' }}>From Connected Friends ({feed.friendJourneys.length})</h3>
              <span className="subtle">Includes Public & Private journeys</span>
            </div>
            {feed.friendJourneys.length === 0 ? (
              <div className="glass-panel panel-pad muted">
                No active journey requests from friends right now. Check the Public Area tab below!
              </div>
            ) : (
              <div className="grid-2">{feed.friendJourneys.map(renderJourneyRequestCard)}</div>
            )}
          </div>

          <div className="wb-divider" />

          <div>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.15rem' }}>From Public Area — New People ({feed.publicAreaJourneys.length})</h3>
              <span className="subtle">Click Accept Request to offer walking together</span>
            </div>
            {feed.publicAreaJourneys.length === 0 ? (
              <div className="glass-panel panel-pad muted">
                No public journey requests from new students right now.
              </div>
            ) : (
              <div className="grid-2">{feed.publicAreaJourneys.map(renderJourneyRequestCard)}</div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Public Area (New People + Comfort Filters) */}
      {activeTab === 'public' && (
        <div className="stack">
          <div className="row-between">
            <div>
              <h3 style={{ fontSize: '1.15rem' }}>Public Area — New People Near You</h3>
              <p className="subtle">Students you haven’t connected with yet who shared a Public journey.</p>
            </div>
            <div className="tab-row">
              {[
                { id: 'all', label: 'All' },
                { id: 'same_hostel', label: 'Same Hostel' },
                { id: 'women_only', label: 'Women-Only' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`tab-btn ${publicFilter === f.id ? 'active' : ''}`}
                  onClick={() => setPublicFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredPublicJourneys.length === 0 ? (
            <div className="glass-panel panel-pad muted">
              No public-area journeys match this comfort filter right now.
            </div>
          ) : (
            <div className="grid-2">{filteredPublicJourneys.map(renderJourneyRequestCard)}</div>
          )}
        </div>
      )}

      {/* TAB 3: Complete Friends Setup RIGHT INSIDE Dashboard */}
      {activeTab === 'friends' && (
        <div className="stack">
          {friendsData.incomingRequests.length > 0 && (
            <div className="glass-panel panel-pad stack-sm">
              <h3 style={{ fontSize: '1.08rem' }}>
                Incoming Friend Requests ({friendsData.incomingRequests.length})
              </h3>
              <div className="grid-2">
                {friendsData.incomingRequests.map((r) => (
                  <div key={r.friendshipId} className="glass-card card-pad row-between wrap">
                    <div className="row">
                      <span
                        className="wb-avatar wb-avatar-sm"
                        style={{ background: r.user.avatar_color || '#38bdf8' }}
                      >
                        {getInitials(r.user.name)}
                      </span>
                      <div>
                        <strong>{r.user.name}</strong>
                        <div className="subtle">{r.user.hostel}</div>
                      </div>
                    </div>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-mint btn-sm"
                        onClick={() => respondFriendRequest(r.friendshipId, 'accept')}
                      >
                        <Check size={13} /> Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => respondFriendRequest(r.friendshipId, 'decline')}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div>
                <h3 style={{ fontSize: '1.15rem' }}>
                  Connected Friends ({friendsData.friends.length})
                </h3>
                <span className="subtle">
                  Friend = already connected person (sees your Private & Public journeys)
                </span>
              </div>
              <span className="badge badge-mint">{friendsData.roamingFriends.length} Roaming Now</span>
            </div>

            {friendsData.friends.length === 0 ? (
              <div className="glass-panel panel-pad muted">
                No connected friends yet. Send a Friend Request from below or from the Public Area!
              </div>
            ) : (
              <div className="grid-2">
                {friendsData.friends.map((f) => (
                  <div key={f.friendshipId} className="min-feature-card stack-sm" style={{ padding: 20 }}>
                    <div className="row-between">
                      <div className="row">
                        <span
                          className="wb-avatar"
                          style={{ background: f.user.avatar_color || '#a78bfa' }}
                        >
                          {getInitials(f.user.name)}
                        </span>
                        <div>
                          <div style={{ fontWeight: 700 }}>{f.user.name}</div>
                          <div className="subtle">
                            {f.user.hostel} · {f.distanceLabel} away · {timeAgo(f.user.last_seen_at)}
                          </div>
                        </div>
                      </div>
                      {f.isRoamingAlone ? (
                        <span className="badge badge-mint">
                          <span className="pulse-dot" /> Roaming
                        </span>
                      ) : (
                        <span className="badge">Offline</span>
                      )}
                    </div>
                    <p className="muted" style={{ fontSize: '0.84rem' }}>
                      {f.activeJourney
                        ? `Route: ${f.activeJourney.start_name} → ${f.activeJourney.end_name}`
                        : f.user.roaming_note || f.user.last_location_name || 'Resting'}
                    </p>
                    <div className="row wrap">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => inviteFriendToJourney(f)}
                      >
                        <Send size={13} /> Invite to Journey
                      </button>
                      <button
                        type="button"
                        className="btn btn-glass btn-sm"
                        onClick={() => openChat(f.user)}
                      >
                        <MessageCircle size={13} /> Chat
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        style={{ marginLeft: 'auto' }}
                        onClick={() => removeFriend(f.friendshipId, f.user.name)}
                        title="Unfriend"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add New Friends by Search */}
          <div className="glass-panel panel-pad stack-sm">
            <div className="row-between">
              <h3 style={{ fontSize: '1.05rem' }}>Send a Friend Request</h3>
              <form className="row" onSubmit={(e) => { e.preventDefault(); loadAll(); }}>
                <input
                  className="glass-input"
                  style={{ width: 230, padding: '7px 12px', fontSize: '0.84rem' }}
                  placeholder="Search name, email, or hostel..."
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                />
                <button type="submit" className="btn btn-glass btn-sm">
                  <Search size={13} />
                </button>
              </form>
            </div>
            <div className="grid-3">
              {friendsData.suggestions.map((s) => (
                <div key={s.user.id} className="glass-card card-pad stack-sm">
                  <div className="row">
                    <span className="wb-avatar wb-avatar-sm" style={{ background: s.user.avatar_color }}>
                      {getInitials(s.user.name)}
                    </span>
                    <div>
                      <strong style={{ fontSize: '0.9rem' }}>{s.user.name}</strong>
                      <div className="subtle">{s.user.hostel}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => sendFriendRequest(s.user.id, s.user.name)}
                  >
                    <UserPlus size={13} /> Add Friend
                  </button>
                </div>
              ))}
              {friendsData.suggestions.length === 0 && (
                <div className="subtle">Everyone matching this search is already connected or pending!</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Live Map & Weather */}
      {activeTab === 'map' && (
        <div className="dashboard-grid">
          <CampusMap
            center={[coords.lat, coords.lng]}
            myPosition={coords}
            activeRoute={previewRoute}
            walkers={[
              ...feed.friendJourneys.map((c) => ({ user: c.owner, activeJourney: c.journey, isFriend: true, distanceLabel: c.distanceLabel })),
              ...feed.publicAreaJourneys.map((c) => ({ user: c.owner, activeJourney: c.journey, isFriend: false, distanceLabel: c.distanceLabel })),
            ]}
            meets={meets}
            pickMode={pickMode}
            onMapClick={handleMapClick}
            height={420}
          />
          <WeatherWidget />
        </div>
      )}

      {/* Direct Buddy Chat Modal */}
      <Modal
        open={Boolean(chatUser)}
        onClose={() => setChatUser(null)}
        title={chatUser ? `Chat with ${chatUser.name}` : 'Chat'}
        subtitle={chatUser ? `${chatUser.hostel} · Real-time messaging` : ''}
      >
        <div className="chat-messages">
          {chatMessages.length === 0 ? (
            <div className="subtle" style={{ textAlign: 'center', padding: 20 }}>
              Say hi and coordinate where to meet!
            </div>
          ) : (
            chatMessages.map((m) => (
              <div
                key={m.id}
                className={`chat-bubble ${m.sender_id === user?.id ? 'chat-bubble-me' : 'chat-bubble-them'}`}
              >
                <div>{m.content}</div>
                <div className="subtle" style={{ fontSize: '0.68rem', marginTop: 3 }}>
                  {formatTimeShort(m.created_at)}
                </div>
              </div>
            ))
          )}
        </div>
        <form onSubmit={sendChat} className="row mt-2">
          <input
            className="glass-input"
            placeholder="Write a message..."
            value={chatDraft}
            onChange={(e) => setChatDraft(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Send size={15} />
          </button>
        </form>
      </Modal>

      {/* Emergency SOS Modal */}
      <Modal
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        title="Emergency SOS Alert"
        subtitle="Instantly sends your live OpenStreetMap GPS link to your connected friends."
      >
        <div className="stack-sm">
          <div className="alert-box">
            Your current location: <strong>{coords.label}</strong> ({coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}).
            <br />
            Pressing send broadcasts a high-priority SOS message to {friendsData.friends.length} connected friend(s).
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" className="btn btn-glass" onClick={() => setSosOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={sosSending}
              onClick={triggerSOS}
            >
              <ShieldAlert size={15} /> {sosSending ? 'Sending SOS...' : 'Send SOS Alert Now'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

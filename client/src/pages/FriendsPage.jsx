import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  MapPin,
  MessageCircle,
  Radio,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocationCtx } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { formatTimeShort, getInitials, timeAgo } from '../lib/geo.js';

export default function FriendsPage() {
  const { user } = useAuth();
  const { coords } = useLocationCtx();
  const { showToast } = useToast();

  const [data, setData] = useState({
    friends: [],
    roamingFriends: [],
    incomingRequests: [],
    outgoingRequests: [],
    suggestions: [],
  });
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('roaming'); // roaming | all | requests | discover

  // Direct chat modal
  const [chatFriend, setChatFriend] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');

  const loadFriends = useCallback(
    async (query = search) => {
      try {
        const qs = new URLSearchParams({ lat: String(coords.lat), lng: String(coords.lng) });
        if (query.trim()) qs.set('search', query.trim());
        const res = await api.get(`/friends?${qs.toString()}`);
        setData(res);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [coords.lat, coords.lng, search, showToast]
  );

  useEffect(() => {
    loadFriends();
  }, [loadFriends]);

  useEffect(() => {
    const socket = getSocket();
    const reload = () => loadFriends();
    socket.on('friends:update', reload);
    socket.on('presence:update', reload);
    socket.on('journey:update', reload);
    return () => {
      socket.off('friends:update', reload);
      socket.off('presence:update', reload);
      socket.off('journey:update', reload);
    };
  }, [loadFriends]);

  const openChat = async (friendUser) => {
    setChatFriend(friendUser);
    try {
      const res = await api.get(`/requests/messages/direct/${friendUser.id}`);
      setMessages(res.messages || []);
    } catch {
      setMessages([]);
    }
  };

  useEffect(() => {
    if (!chatFriend || !user) return;
    const socket = getSocket();
    const roomId = [String(user.id), String(chatFriend.id)].sort().join('__');
    const handler = (msg) => {
      if (msg.room_type === 'direct' && msg.room_id === roomId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    socket.on('chat:message', handler);
    return () => socket.off('chat:message', handler);
  }, [chatFriend, user]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !chatFriend) return;
    try {
      const res = await api.post(`/requests/messages/direct/${chatFriend.id}`, {
        content: draft.trim(),
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setDraft('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const sendFriendReq = async (userId, name) => {
    try {
      await api.post('/friends/request', { userId });
      showToast(`Friend request sent to ${name}!`, 'success');
      loadFriends();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const respondReq = async (friendshipId, action) => {
    try {
      await api.patch(`/friends/${friendshipId}`, { action });
      showToast(action === 'accept' ? 'Friend added!' : 'Request declined.', 'success');
      loadFriends();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const removeFriend = async (friendshipId, name) => {
    try {
      await api.delete(`/friends/${friendshipId}`);
      showToast(`Removed ${name} from friend list.`, 'info');
      loadFriends();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const sendWalkInvite = async (entry) => {
    try {
      await api.post('/requests/walk', {
        toUserId: entry.user.id,
        journeyId: entry.activeJourney?.id || null,
        message: `Hey ${entry.user.name.split(' ')[0]}! Spotted you roaming on campus — wanna walk back to hostel together?`,
      });
      showToast(`Walk invite sent to ${entry.user.name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const shownFriends = tab === 'roaming' ? data.roamingFriends : data.friends;

  return (
    <div className="page-container stack-lg">
      <div className="row-between">
        <div>
          <span className="glass-pill pill-mint" style={{ marginBottom: 8 }}>
            <Radio size={13} /> Friend Roaming Radar
          </span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)' }}>Friends & Campus Roaming</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Spot friends roaming alone right now, chat live, or add new classmates.
          </p>
        </div>

        <div className="row-wrap">
          <span className="glass-pill pill-warm">{data.roamingFriends.length} Roaming Now</span>
          <span className="glass-pill pill-ice">{data.friends.length} Friends</span>
        </div>
      </div>

      <div className="glass-panel row-between" style={{ padding: 16 }}>
        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${tab === 'roaming' ? 'active' : ''}`}
            onClick={() => setTab('roaming')}
          >
            Roaming Alone ({data.roamingFriends.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'all' ? 'active' : ''}`}
            onClick={() => setTab('all')}
          >
            All Friends ({data.friends.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'requests' ? 'active' : ''}`}
            onClick={() => setTab('requests')}
          >
            Requests ({data.incomingRequests.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'discover' ? 'active' : ''}`}
            onClick={() => setTab('discover')}
          >
            Find Students
          </button>
        </div>

        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            setTab('discover');
            loadFriends(search);
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#7dd3fc',
              }}
            />
            <input
              className="glass-input"
              style={{ paddingLeft: 34, paddingTop: 8, paddingBottom: 8, minWidth: 215 }}
              placeholder="Search name or hostel..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-glass btn-sm">
            Search
          </button>
        </form>
      </div>

      {(tab === 'roaming' || tab === 'all') &&
        (shownFriends.length === 0 ? (
          <div className="glass-card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
            {tab === 'roaming'
              ? 'No friends are roaming alone right now. Check All Friends or Find Students!'
              : 'You have not added any friends yet. Check Find Students to connect!'}
          </div>
        ) : (
          <div className="cards-grid">
            {shownFriends.map((f) => (
              <div key={f.friendshipId} className="glass-card glass-card-interactive stack-sm" style={{ padding: 20 }}>
                <div className="row-between">
                  <div className="row" style={{ gap: 11 }}>
                    <span
                      className="avatar"
                      style={{
                        width: 44,
                        height: 44,
                        fontSize: '0.9rem',
                        background: f.user.avatar_color || '#a78bfa',
                      }}
                    >
                      {getInitials(f.user.name)}
                    </span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1rem' }}>{f.user.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {f.user.hostel} · seen {timeAgo(f.user.last_seen_at)}
                      </div>
                    </div>
                  </div>
                  {f.isRoamingAlone ? (
                    <span className="glass-pill pill-warm">
                      <span className="pulse-dot" style={{ width: 7, height: 7 }} /> Roaming
                    </span>
                  ) : (
                    <span className="glass-pill">Offline</span>
                  )}
                </div>

                <div className="row-wrap">
                  <span className="glass-pill pill-ice">{f.distanceLabel} away</span>
                  {f.user.last_location_name && (
                    <span className="glass-pill">
                      <MapPin size={12} /> {f.user.last_location_name}
                    </span>
                  )}
                </div>

                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  {f.activeJourney
                    ? `Route: ${f.activeJourney.start_name} → ${f.activeJourney.end_name}`
                    : f.user.roaming_note || f.user.bio || 'No status note right now.'}
                </p>

                <div className="row-wrap" style={{ marginTop: 4 }}>
                  <button className="btn btn-primary btn-sm" onClick={() => sendWalkInvite(f)}>
                    <Send size={14} /> Walk Together
                  </button>
                  <button className="btn btn-glass btn-sm" onClick={() => openChat(f.user)}>
                    <MessageCircle size={14} /> Chat
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    style={{ marginLeft: 'auto', padding: '7px 9px' }}
                    onClick={() => removeFriend(f.friendshipId, f.user.name)}
                    title="Remove friend"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

      {tab === 'requests' && (
        <div className="two-col-grid">
          <div className="glass-panel stack-sm" style={{ padding: 22 }}>
            <h2 style={{ fontSize: '1.15rem' }}>Incoming Friend Requests</h2>
            {data.incomingRequests.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No pending incoming requests.</p>
            ) : (
              data.incomingRequests.map((r) => (
                <div key={r.friendshipId} className="glass-subcard row-between" style={{ padding: '12px 14px' }}>
                  <div className="row" style={{ gap: 10 }}>
                    <span
                      className="avatar"
                      style={{ width: 38, height: 38, fontSize: '0.82rem', background: r.user.avatar_color }}
                    >
                      {getInitials(r.user.name)}
                    </span>
                    <div>
                      <div style={{ fontWeight: 600 }}>{r.user.name}</div>
                      <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>{r.user.hostel}</div>
                    </div>
                  </div>
                  <div className="row">
                    <button className="btn btn-primary btn-sm" onClick={() => respondReq(r.friendshipId, 'accept')}>
                      <Check size={14} /> Accept
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => respondReq(r.friendshipId, 'decline')}>
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="glass-panel stack-sm" style={{ padding: 22 }}>
            <h2 style={{ fontSize: '1.15rem' }}>Sent Requests</h2>
            {data.outgoingRequests.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No outgoing requests waiting.</p>
            ) : (
              data.outgoingRequests.map((r) => (
                <div key={r.friendshipId} className="glass-subcard row-between" style={{ padding: '12px 14px' }}>
                  <div className="row" style={{ gap: 10 }}>
                    <span
                      className="avatar"
                      style={{ width: 38, height: 38, fontSize: '0.82rem', background: r.user.avatar_color }}
                    >
                      {getInitials(r.user.name)}
                    </span>
                    <div>
                      <div style={{ fontWeight: 600 }}>{r.user.name}</div>
                      <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>{r.user.hostel}</div>
                    </div>
                  </div>
                  <span className="glass-pill pill-warm">Pending</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'discover' && (
        <div className="cards-grid">
          {data.suggestions.length === 0 ? (
            <div className="glass-card" style={{ padding: 24, color: 'var(--text-muted)' }}>
              No new students match that search.
            </div>
          ) : (
            data.suggestions.map((s) => (
              <div key={s.user.id} className="glass-card stack-sm" style={{ padding: 18 }}>
                <div className="row-between">
                  <div className="row" style={{ gap: 10 }}>
                    <span
                      className="avatar"
                      style={{ width: 42, height: 42, fontSize: '0.88rem', background: s.user.avatar_color }}
                    >
                      {getInitials(s.user.name)}
                    </span>
                    <div>
                      <div style={{ fontWeight: 700 }}>{s.user.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {s.user.department} · {s.user.hostel}
                      </div>
                    </div>
                  </div>
                  <span className="glass-pill pill-ice">{s.distanceLabel}</span>
                </div>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                  {s.user.bio || 'Student on campus'}
                </p>
                <button className="btn btn-primary btn-sm" onClick={() => sendFriendReq(s.user.id, s.user.name)}>
                  <UserPlus size={14} /> Add Friend
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        open={Boolean(chatFriend)}
        onClose={() => setChatFriend(null)}
        title={chatFriend ? `Chat with ${chatFriend.name}` : 'Chat'}
        subtitle={chatFriend ? `${chatFriend.hostel} · Live buddy messaging` : ''}
        maxWidth={500}
      >
        <div className="stack-md">
          <div className="chat-stream">
            {messages.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.85rem', margin: '18px 0' }}>
                No messages yet — say hello to coordinate your walk!
              </p>
            ) : (
              messages.map((m) => {
                const mine = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`chat-bubble ${mine ? 'mine' : ''}`}>
                    <div>{m.content}</div>
                    <div
                      style={{
                        fontSize: '0.68rem',
                        color: 'var(--text-muted)',
                        marginTop: 3,
                        textAlign: mine ? 'right' : 'left',
                      }}
                    >
                      {formatTimeShort(m.created_at)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <form onSubmit={sendMessage} className="row">
            <input
              className="glass-input"
              placeholder="Write a message..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              <Send size={15} />
            </button>
          </form>
        </div>
      </Modal>
    </div>
  );
}

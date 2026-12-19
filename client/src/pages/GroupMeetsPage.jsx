import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocationCtx } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { formatSchedule, formatTimeShort, getInitials, toLocalDateTimeInput } from '../lib/geo.js';

export default function GroupMeetsPage() {
  const { user } = useAuth();
  const { coords, presets } = useLocationCtx();
  const { showToast } = useToast();

  const [meets, setMeets] = useState([]);
  const [filter, setFilter] = useState('all'); // all | public | private | joined
  const [inviteInput, setInviteInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetPoint, setMeetPoint] = useState('Central Library');
  const [destination, setDestination] = useState(user?.hostel || 'Aurora Hostel (North)');
  const [scheduledFor, setScheduledFor] = useState(toLocalDateTimeInput(40));
  const [visibility, setVisibility] = useState('public');
  const [maxMembers, setMaxMembers] = useState(8);
  const [tags, setTags] = useState('Safety Walk, Winter');
  const [creating, setCreating] = useState(false);

  // Private join prompt modal
  const [privatePrompt, setPrivatePrompt] = useState(null);
  const [privateCode, setPrivateCode] = useState('');

  // Group chat modal
  const [chatMeet, setChatMeet] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');

  const loadMeets = useCallback(async () => {
    try {
      const data = await api.get(`/meets?filter=${filter}&lat=${coords.lat}&lng=${coords.lng}`);
      setMeets(data.meets || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [filter, coords.lat, coords.lng, showToast]);

  useEffect(() => {
    loadMeets();
  }, [loadMeets]);

  useEffect(() => {
    const socket = getSocket();
    socket.on('meets:update', loadMeets);
    return () => socket.off('meets:update', loadMeets);
  }, [loadMeets]);

  const handleCreateMeet = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const mPreset = presets.find((p) => p.name === meetPoint);
      const dPreset = presets.find((p) => p.name === destination);
      const res = await api.post('/meets', {
        title,
        description,
        meet_point: meetPoint,
        meet_lat: mPreset?.lat,
        meet_lng: mPreset?.lng,
        destination,
        dest_lat: dPreset?.lat,
        dest_lng: dPreset?.lng,
        scheduled_for: new Date(scheduledFor).toISOString(),
        visibility,
        max_members: Number(maxMembers),
        tags,
      });
      showToast(
        res.meet.visibility === 'private'
          ? `Private meet created! Invite code: ${res.meet.invite_code}`
          : 'Public group meet scheduled!',
        'success'
      );
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setScheduledFor(toLocalDateTimeInput(40));
      loadMeets();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    try {
      const res = await api.post('/meets/join-by-code', { invite_code: inviteInput.trim() });
      showToast(`Joined private meet: ${res.title}`, 'success');
      setInviteInput('');
      loadMeets();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleJoinMeet = async (meet, code = '') => {
    if (meet.visibility === 'private' && !code && !meet.isJoined) {
      setPrivatePrompt(meet);
      setPrivateCode('');
      return;
    }
    try {
      await api.post(`/meets/${meet.id}/join`, code ? { invite_code: code } : {});
      showToast(`Joined "${meet.title}"!`, 'success');
      setPrivatePrompt(null);
      loadMeets();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLeaveMeet = async (meet) => {
    try {
      await api.post(`/meets/${meet.id}/leave`);
      showToast(`Left "${meet.title}".`, 'info');
      loadMeets();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteMeet = async (meet) => {
    try {
      await api.delete(`/meets/${meet.id}`);
      showToast('Group meet cancelled.', 'info');
      loadMeets();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const copyCode = (code) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    showToast(`Invite code ${code} copied!`, 'info');
  };

  const openMeetChat = async (meet) => {
    setChatMeet(meet);
    try {
      const res = await api.get(`/requests/messages/meet/${meet.id}`);
      setMessages(res.messages || []);
    } catch {
      setMessages([]);
    }
  };

  useEffect(() => {
    if (!chatMeet) return;
    const socket = getSocket();
    const handler = (msg) => {
      if (msg.room_type === 'meet' && msg.room_id === chatMeet.id) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    socket.on('chat:message', handler);
    return () => socket.off('chat:message', handler);
  }, [chatMeet]);

  const sendMeetMessage = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !chatMeet) return;
    try {
      const res = await api.post(`/requests/messages/meet/${chatMeet.id}`, {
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

  return (
    <div className="page-container stack-lg">
      <div className="row-between">
        <div>
          <span className="glass-pill pill-warm" style={{ marginBottom: 8 }}>
            <CalendarClock size={13} /> Scheduled Group Walks
          </span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)' }}>Group Meets (Public & Private)</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Schedule a group walk back to your hostel or join one with a private invite code.
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={17} /> Schedule Group Meet
        </button>
      </div>

      <div className="glass-panel row-between" style={{ padding: 16 }}>
        <div className="tab-bar">
          {[
            { id: 'all', label: 'All Meets' },
            { id: 'public', label: 'Public' },
            { id: 'private', label: 'Private' },
            { id: 'joined', label: 'My Joined' },
          ].map((t) => (
            <button
              key={t.id}
              className={`tab-btn ${filter === t.id ? 'active' : ''}`}
              onClick={() => setFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleJoinByCode} className="row" style={{ flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <KeyRound
              size={14}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#fde68a',
              }}
            />
            <input
              className="glass-input"
              style={{ paddingLeft: 34, paddingTop: 8, paddingBottom: 8, width: 205 }}
              placeholder="Code (e.g. WB-SNOW24)"
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
            />
          </div>
          <button type="submit" className="btn btn-warm btn-sm">
            Join Private
          </button>
        </form>
      </div>

      {meets.length === 0 ? (
        <div className="glass-card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
          No group meets found under this filter. Create one to start a winter walk crew!
        </div>
      ) : (
        <div className="cards-grid">
          {meets.map((m) => (
            <div key={m.id} className="glass-card glass-card-interactive stack-sm" style={{ padding: 20 }}>
              <div className="row-between">
                <span className={`glass-pill ${m.visibility === 'private' ? 'pill-rose' : 'pill-ice'}`}>
                  {m.visibility === 'private' ? <Lock size={12} /> : <Globe size={12} />}
                  {m.visibility === 'private' ? 'Private Meet' : 'Public Meet'}
                </span>
                <span className="glass-pill">
                  <Users size={12} /> {m.memberCount}/{m.max_members}
                </span>
              </div>

              <div>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 4 }}>{m.title}</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  {m.description || 'Scheduled campus winter walk.'}
                </p>
              </div>

              <div className="glass-subcard stack-sm" style={{ padding: '10px 12px', gap: 5, fontSize: '0.83rem' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Route:</span>{' '}
                  <strong>
                    {m.meet_point} → {m.destination}
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Departure:</span>{' '}
                  <strong style={{ color: '#fde68a' }}>{formatSchedule(m.scheduled_for)}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Host:</span> {m.creator?.name || 'Campus Student'}{' '}
                  <span style={{ color: 'var(--text-muted)' }}>· {m.distanceLabel} away</span>
                </div>
              </div>

              {m.visibility === 'private' && m.invite_code && (
                <div
                  className="row-between glass-subcard"
                  style={{ padding: '8px 12px', borderColor: 'rgba(251,191,36,0.35)' }}
                >
                  <span style={{ fontSize: '0.8rem', color: '#fde68a' }}>
                    Invite Code: <strong>{m.invite_code}</strong>
                  </span>
                  <button
                    className="btn btn-glass btn-sm"
                    style={{ padding: '4px 8px', fontSize: '0.73rem' }}
                    onClick={() => copyCode(m.invite_code)}
                  >
                    <Copy size={12} /> Copy
                  </button>
                </div>
              )}

              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {(m.members || []).slice(0, 6).map((mem) => (
                  <span
                    key={mem.id}
                    className="avatar"
                    title={mem.name}
                    style={{ width: 28, height: 28, fontSize: '0.68rem', background: mem.avatar_color }}
                  >
                    {getInitials(mem.name)}
                  </span>
                ))}
                {(m.tags || []).slice(0, 3).map((tag) => (
                  <span key={tag} className="glass-pill" style={{ padding: '3px 8px', fontSize: '0.7rem' }}>
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="row-wrap" style={{ marginTop: 4 }}>
                {m.isJoined ? (
                  <>
                    <span className="glass-pill pill-mint">
                      <CheckCircle2 size={12} /> Joined
                    </span>
                    <button className="btn btn-primary btn-sm" onClick={() => openMeetChat(m)}>
                      <MessageCircle size={14} /> Group Chat
                    </button>
                    {!m.isCreator && (
                      <button className="btn btn-glass btn-sm" onClick={() => handleLeaveMeet(m)}>
                        <LogOut size={13} /> Leave
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => handleJoinMeet(m)}
                    disabled={m.isFull}
                  >
                    {m.isFull ? 'Meet Full' : m.visibility === 'private' ? 'Join with Code' : 'Join Public Meet'}
                  </button>
                )}

                {m.isCreator && (
                  <button
                    className="btn btn-danger btn-sm"
                    style={{ marginLeft: 'auto', padding: '7px 9px' }}
                    onClick={() => handleDeleteMeet(m)}
                    title="Cancel meet"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Schedule a Group Meet"
        subtitle="Choose Public (open to all students) or Private (protected by an invite code)."
      >
        <form onSubmit={handleCreateMeet} className="stack-sm">
          <div>
            <label className="field-label">Meet Title</label>
            <input
              className="glass-input"
              placeholder="e.g., 9:30 PM Library to Pinewood Walk"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-grid-2">
            <div>
              <label className="field-label">Visibility</label>
              <select className="glass-select" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                <option value="public">Public (Anyone can join)</option>
                <option value="private">Private (Invite code required)</option>
              </select>
            </div>
            <div>
              <label className="field-label">Max Members</label>
              <input
                type="number"
                min={2}
                max={30}
                className="glass-input"
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label className="field-label">Meeting Point</label>
              <input
                className="glass-input"
                list="meet-preset-list"
                value={meetPoint}
                onChange={(e) => setMeetPoint(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label">Destination Hostel</label>
              <input
                className="glass-input"
                list="meet-preset-list"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
              />
            </div>
          </div>
          <datalist id="meet-preset-list">
            {presets.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>

          <div>
            <label className="field-label">Scheduled Departure Time</label>
            <input
              type="datetime-local"
              className="glass-input"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="field-label">Description</label>
            <textarea
              className="glass-textarea"
              placeholder="Share where exactly to gather, pace, or fog tips..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="field-label">Tags (comma separated)</label>
            <input
              className="glass-input"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Chai, Library, Safe Walk"
            />
          </div>

          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" className="btn btn-glass" onClick={() => setShowCreate(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? 'Scheduling...' : visibility === 'private' ? 'Create Private Meet' : 'Create Public Meet'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(privatePrompt)}
        onClose={() => setPrivatePrompt(null)}
        title="Enter Private Invite Code"
        subtitle={privatePrompt ? `Join "${privatePrompt.title}"` : ''}
        maxWidth={420}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleJoinMeet(privatePrompt, privateCode);
          }}
          className="stack-md"
        >
          <input
            className="glass-input"
            placeholder="e.g., WB-SNOW24"
            value={privateCode}
            onChange={(e) => setPrivateCode(e.target.value.toUpperCase())}
            required
          />
          <button type="submit" className="btn btn-warm">
            Verify & Join Meet
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(chatMeet)}
        onClose={() => setChatMeet(null)}
        title={chatMeet ? chatMeet.title : 'Group Chat'}
        subtitle={chatMeet ? `${chatMeet.meet_point} → ${chatMeet.destination} · ${chatMeet.memberCount} members` : ''}
        maxWidth={520}
      >
        <div className="stack-md">
          <div className="chat-stream">
            {messages.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.85rem', margin: '18px 0' }}>
                No group messages yet — coordinate your meeting spot!
              </p>
            ) : (
              messages.map((m) => {
                const mine = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`chat-bubble ${mine ? 'mine' : ''}`}>
                    {!mine && (
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#7dd3fc', marginBottom: 2 }}>
                        {m.sender?.name || 'Student'}
                      </div>
                    )}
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

          <form onSubmit={sendMeetMessage} className="row">
            <input
              className="glass-input"
              placeholder="Message everyone in this group meet..."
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

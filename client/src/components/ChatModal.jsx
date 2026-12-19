import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import Modal from './Modal.jsx';
import { apiFetch } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatRelativeTime } from '../lib/geo.js';

export default function ChatModal({ open, onClose, roomType, targetId, title, subtitle }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [roomId, setRoomId] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!open || !targetId) return;
    let active = true;
    apiFetch(`/requests/messages/${roomType}/${targetId}`)
      .then((d) => {
        if (!active) return;
        setRoomId(d.roomId);
        setMessages(d.messages || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, roomType, targetId]);

  useEffect(() => {
    if (!open || !roomId) return;
    const socket = getSocket();
    const handler = (msg) => {
      if (msg.room_type === roomType && msg.room_id === roomId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    socket.on('chat:message', handler);
    return () => {
      socket.off('chat:message', handler);
    };
  }, [open, roomType, roomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const { message } = await apiFetch(`/requests/messages/${roomType}/${targetId}`, {
        method: 'POST',
        body: { content },
      });
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle}>
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="subtle" style={{ textAlign: 'center', padding: '24px 0' }}>
            No messages yet. Say hi and coordinate your meeting spot!
          </div>
        ) : (
          messages.map((m) => {
            const isMe = m.sender_id === user?.id;
            return (
              <div
                key={m.id}
                className={`chat-bubble ${isMe ? 'chat-bubble-me' : 'chat-bubble-them'}`}
              >
                {!isMe && (
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#7dd3fc', marginBottom: 3 }}>
                    {m.sender?.name || 'Buddy'}
                  </div>
                )}
                <div>{m.content}</div>
                <div style={{ fontSize: '0.68rem', color: 'rgba(214,230,248,0.55)', marginTop: 4 }}>
                  {formatRelativeTime(m.created_at)}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form className="row mt-2" onSubmit={sendMessage}>
        <input
          className="glass-input"
          placeholder="Type a quick message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()}>
          <Send size={15} /> Send
        </button>
      </form>
    </Modal>
  );
}


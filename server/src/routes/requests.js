import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth, sanitizeUser } from '../auth.js';

const router = Router();

function directRoomId(a, b) {
  return [String(a), String(b)].sort().join('__');
}

// List walk-together requests (incoming + outgoing)
router.get('/walk', requireAuth, async (req, res) => {
  try {
    const [requests, users] = await Promise.all([db.listWalkRequests(), db.listUsers()]);
    const userMap = new Map(users.map((u) => [u.id, u]));

    const decorate = (r) => ({
      ...r,
      fromUser: sanitizeUser(userMap.get(r.from_user_id)),
      toUser: sanitizeUser(userMap.get(r.to_user_id)),
    });

    const incoming = requests.filter((r) => r.to_user_id === req.userId).map(decorate);
    const outgoing = requests.filter((r) => r.from_user_id === req.userId).map(decorate);
    res.json({ incoming, outgoing });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send a walk-together invite to another student
router.post('/walk', requireAuth, async (req, res) => {
  try {
    const { toUserId, journeyId, message } = req.body || {};
    if (!toUserId || toUserId === req.userId) {
      return res.status(400).json({ error: 'Valid recipient student is required.' });
    }
    const target = await db.getUserById(toUserId);
    if (!target) return res.status(404).json({ error: 'Student not found.' });

    const created = await db.createWalkRequest({
      from_user_id: req.userId,
      to_user_id: toUserId,
      journey_id: journeyId || null,
      message: message || 'Want to walk back to the hostel together?',
    });

    const me = await db.getUserById(req.userId);
    const payload = {
      ...created,
      fromUser: sanitizeUser(me),
      toUser: sanitizeUser(target),
    };

    const io = req.app.get('io');
    if (io) io.emit('walk:request', payload);

    res.status(201).json({ request: payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Accept or decline a walk request
router.patch('/walk/:id', requireAuth, async (req, res) => {
  try {
    const { action } = req.body || {};
    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({ error: 'Action must be accept or decline.' });
    }
    const existing = await db.getWalkRequestById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Walk request not found.' });
    if (existing.to_user_id !== req.userId) {
      return res.status(403).json({ error: 'Only the recipient can respond to this request.' });
    }

    const updated = await db.updateWalkRequest(existing.id, {
      status: action === 'accept' ? 'accepted' : 'declined',
    });

    const io = req.app.get('io');
    if (io) io.emit('walk:updated', updated);

    res.json({ request: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch chat messages for a direct buddy chat or a group meet
router.get('/messages/:roomType/:targetId', requireAuth, async (req, res) => {
  try {
    const { roomType, targetId } = req.params;
    if (!['direct', 'meet'].includes(roomType)) {
      return res.status(400).json({ error: 'Invalid room type.' });
    }
    const roomId = roomType === 'direct' ? directRoomId(req.userId, targetId) : targetId;
    const [messages, users] = await Promise.all([
      db.listMessages(roomType, roomId),
      db.listUsers(),
    ]);
    const userMap = new Map(users.map((u) => [u.id, sanitizeUser(u)]));

    res.json({
      roomId,
      messages: messages.map((m) => ({
        ...m,
        sender: userMap.get(m.sender_id) || null,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send chat message
router.post('/messages/:roomType/:targetId', requireAuth, async (req, res) => {
  try {
    const { roomType, targetId } = req.params;
    const content = String(req.body?.content || '').trim();
    if (!['direct', 'meet'].includes(roomType)) {
      return res.status(400).json({ error: 'Invalid room type.' });
    }
    if (!content) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    const roomId = roomType === 'direct' ? directRoomId(req.userId, targetId) : targetId;
    const msg = await db.createMessage({
      room_type: roomType,
      room_id: roomId,
      sender_id: req.userId,
      content,
    });
    const sender = sanitizeUser(await db.getUserById(req.userId));
    const enriched = { ...msg, sender };

    const io = req.app.get('io');
    if (io) io.emit('chat:message', enriched);

    res.status(201).json({ message: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;


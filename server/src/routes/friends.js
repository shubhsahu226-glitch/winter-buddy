import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth, sanitizeUser } from '../auth.js';
import { distanceMeters, estimateWalkMinutes, formatDistance } from '../utils/geo.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const [users, friendships, journeys, me] = await Promise.all([
      db.listUsers(),
      db.listFriendships(),
      db.listJourneys({ status: 'active' }),
      db.getUserById(req.userId),
    ]);

    const refLat = req.query.lat != null && req.query.lat !== '' ? Number(req.query.lat) : me?.last_lat;
    const refLng = req.query.lng != null && req.query.lng !== '' ? Number(req.query.lng) : me?.last_lng;

    const userMap = new Map(users.map((u) => [u.id, u]));
    const journeyMap = new Map(journeys.map((j) => [j.user_id, j]));

    const friends = [];
    const incomingRequests = [];
    const outgoingRequests = [];
    const connectedIds = new Set([req.userId]);

    for (const f of friendships) {
      if (f.requester_id !== req.userId && f.addressee_id !== req.userId) continue;
      const otherId = f.requester_id === req.userId ? f.addressee_id : f.requester_id;
      const other = userMap.get(otherId);
      if (!other) continue;
      connectedIds.add(otherId);

      const j = journeyMap.get(otherId) || null;
      const dist = distanceMeters(refLat, refLng, j ? j.start_lat : other.last_lat, j ? j.start_lng : other.last_lng);

      const entry = {
        friendshipId: f.id,
        status: f.status,
        user: sanitizeUser(other),
        activeJourney: j,
        distanceMeters: dist,
        distanceLabel: formatDistance(dist),
        walkMinutesAway: estimateWalkMinutes(dist),
        isRoamingAlone: Boolean(other.is_roaming) || Boolean(j),
      };

      if (f.status === 'accepted') friends.push(entry);
      else if (f.status === 'pending' && f.addressee_id === req.userId) incomingRequests.push(entry);
      else if (f.status === 'pending' && f.requester_id === req.userId) outgoingRequests.push(entry);
    }

    friends.sort((a, b) => {
      if (a.isRoamingAlone !== b.isRoamingAlone) return a.isRoamingAlone ? -1 : 1;
      return (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999);
    });

    const q = String(req.query.search || '').trim().toLowerCase();
    let suggestions = users
      .filter((u) => !connectedIds.has(u.id))
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.hostel || '').toLowerCase().includes(q) ||
          (u.department || '').toLowerCase().includes(q)
        );
      })
      .map((u) => {
        const j = journeyMap.get(u.id) || null;
        const dist = distanceMeters(refLat, refLng, u.last_lat, u.last_lng);
        return {
          user: sanitizeUser(u),
          activeJourney: j && j.visibility === 'campus' ? j : null,
          distanceMeters: dist,
          distanceLabel: formatDistance(dist),
          isRoamingAlone: Boolean(u.is_roaming) || Boolean(j && j.visibility === 'campus'),
        };
      });

    res.json({
      friends,
      roamingFriends: friends.filter((f) => f.isRoamingAlone),
      incomingRequests,
      outgoingRequests,
      suggestions,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/request', requireAuth, async (req, res) => {
  try {
    const { userId } = req.body || {};
    if (!userId || userId === req.userId) {
      return res.status(400).json({ error: 'Valid target student ID is required.' });
    }
    const target = await db.getUserById(userId);
    if (!target) return res.status(404).json({ error: 'Student not found.' });

    const friendship = await db.createFriendship({
      requester_id: req.userId,
      addressee_id: userId,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('friends:update', { userIds: [req.userId, userId] });
    }

    res.status(201).json({ friendship });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const { action } = req.body || {}; // accept | decline
    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({ error: 'Action must be accept or decline.' });
    }
    const all = await db.listFriendships();
    const row = all.find((f) => f.id === req.params.id);
    if (!row) return res.status(404).json({ error: 'Friend request not found.' });
    if (row.addressee_id !== req.userId) {
      return res.status(403).json({ error: 'Only the recipient can respond to this request.' });
    }

    const updated = await db.updateFriendship(row.id, {
      status: action === 'accept' ? 'accepted' : 'declined',
    });

    const io = req.app.get('io');
    if (io) io.emit('friends:update', { userIds: [row.requester_id, row.addressee_id] });

    res.json({ friendship: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const all = await db.listFriendships();
    const row = all.find((f) => f.id === req.params.id);
    if (!row) return res.status(404).json({ error: 'Friendship not found.' });
    if (row.requester_id !== req.userId && row.addressee_id !== req.userId) {
      return res.status(403).json({ error: 'Not authorized to remove this connection.' });
    }
    await db.deleteFriendship(row.id);

    const io = req.app.get('io');
    if (io) io.emit('friends:update', { userIds: [row.requester_id, row.addressee_id] });

    res.json({ removed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;


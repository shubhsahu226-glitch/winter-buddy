import { Router } from 'express';
import { db } from '../db/index.js';
import { optionalAuth, requireAuth, sanitizeUser } from '../auth.js';
import { distanceMeters, findLandmarkByName, formatDistance } from '../utils/geo.js';

const router = Router();

function enrichMeet(meet, members, userMap, viewerId, refLat, refLng) {
  const memberIds = members.filter((m) => m.meet_id === meet.id).map((m) => m.user_id);
  const memberUsers = memberIds.map((id) => sanitizeUser(userMap.get(id))).filter(Boolean);
  const isJoined = viewerId ? memberIds.includes(viewerId) : false;
  const isCreator = viewerId ? meet.creator_id === viewerId : false;
  const dist = distanceMeters(refLat, refLng, meet.meet_lat, meet.meet_lng);

  return {
    ...meet,
    // Hide private invite code from non-members
    invite_code: meet.visibility === 'private' && !(isJoined || isCreator) ? null : meet.invite_code,
    creator: sanitizeUser(userMap.get(meet.creator_id)) || null,
    memberCount: memberUsers.length,
    members: memberUsers,
    isJoined,
    isCreator,
    isFull: memberUsers.length >= meet.max_members,
    distanceMeters: dist,
    distanceLabel: formatDistance(dist),
  };
}

// Public preview (for HomePage) or full list for authenticated students
router.get('/', optionalAuth, async (req, res) => {
  try {
    const [meets, members, users] = await Promise.all([
      db.listGroupMeets(),
      db.listGroupMeetMembers(),
      db.listUsers(),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const me = req.userId ? userMap.get(req.userId) : null;
    const refLat = req.query.lat != null && req.query.lat !== '' ? Number(req.query.lat) : me?.last_lat;
    const refLng = req.query.lng != null && req.query.lng !== '' ? Number(req.query.lng) : me?.last_lng;
    const filter = String(req.query.filter || 'all'); // all | public | private | joined

    let enriched = meets.map((m) => enrichMeet(m, members, userMap, req.userId, refLat, refLng));

    if (!req.userId) {
      // Unauthenticated visitors on homepage only see public meets (no member emails)
      enriched = enriched
        .filter((m) => m.visibility === 'public')
        .map((m) => ({
          id: m.id,
          title: m.title,
          meet_point: m.meet_point,
          destination: m.destination,
          scheduled_for: m.scheduled_for,
          visibility: m.visibility,
          memberCount: m.memberCount,
          max_members: m.max_members,
          tags: m.tags,
        }));
      return res.json({ meets: enriched });
    }

    if (filter === 'public') enriched = enriched.filter((m) => m.visibility === 'public');
    if (filter === 'private') enriched = enriched.filter((m) => m.visibility === 'private');
    if (filter === 'joined') enriched = enriched.filter((m) => m.isJoined);

    res.json({ meets: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a public or private scheduled group meet
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      title,
      description,
      meet_point,
      meet_lat,
      meet_lng,
      destination,
      dest_lat,
      dest_lng,
      scheduled_for,
      visibility,
      max_members,
      tags,
    } = req.body || {};

    if (!title || !meet_point || !destination || !scheduled_for) {
      return res.status(400).json({
        error: 'Title, meeting point, destination, and schedule time are required.',
      });
    }

    const meetPreset = findLandmarkByName(meet_point);
    const destPreset = findLandmarkByName(destination);
    const mLat = meet_lat != null ? Number(meet_lat) : meetPreset?.lat ?? 28.5456;
    const mLng = meet_lng != null ? Number(meet_lng) : meetPreset?.lng ?? 77.1912;
    const dLat = dest_lat != null ? Number(dest_lat) : destPreset?.lat ?? 28.5484;
    const dLng = dest_lng != null ? Number(dest_lng) : destPreset?.lng ?? 77.1961;

    const tagArray = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : String(tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    const created = await db.createGroupMeet({
      creator_id: req.userId,
      title,
      description,
      meet_point: meet_point.trim(),
      meet_lat: mLat,
      meet_lng: mLng,
      destination: destination.trim(),
      dest_lat: dLat,
      dest_lng: dLng,
      scheduled_for: new Date(scheduled_for).toISOString(),
      visibility: visibility === 'private' ? 'private' : 'public',
      max_members: Math.max(2, Math.min(30, Number(max_members || 8))),
      tags: tagArray,
    });

    const [members, users] = await Promise.all([db.listGroupMeetMembers(), db.listUsers()]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const enriched = enrichMeet(created, members, userMap, req.userId, mLat, mLng);

    const io = req.app.get('io');
    if (io) io.emit('meets:update', { meetId: created.id });

    res.status(201).json({ meet: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Join a private meet directly using invite code
router.post('/join-by-code', requireAuth, async (req, res) => {
  try {
    const code = String(req.body?.invite_code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'Please enter a private invite code.' });
    }
    const meet = await db.getGroupMeetByInviteCode(code);
    if (!meet) {
      return res.status(404).json({ error: 'No private group meet found with that invite code.' });
    }
    const members = await db.listGroupMeetMembers(meet.id);
    const alreadyIn = members.some((m) => m.user_id === req.userId);
    if (!alreadyIn && members.length >= meet.max_members) {
      return res.status(409).json({ error: 'This group meet is already full.' });
    }
    await db.joinGroupMeet(meet.id, req.userId);

    const io = req.app.get('io');
    if (io) io.emit('meets:update', { meetId: meet.id });

    res.json({ joined: true, meetId: meet.id, title: meet.title });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Join a meet by ID (private meets require invite code unless already creator/member)
router.post('/:id/join', requireAuth, async (req, res) => {
  try {
    const meet = await db.getGroupMeetById(req.params.id);
    if (!meet) return res.status(404).json({ error: 'Group meet not found.' });

    const members = await db.listGroupMeetMembers(meet.id);
    const alreadyIn = members.some((m) => m.user_id === req.userId);
    if (alreadyIn) return res.json({ joined: true, alreadyMember: true });

    if (meet.visibility === 'private') {
      const supplied = String(req.body?.invite_code || '').trim().toUpperCase();
      if (!supplied || supplied !== String(meet.invite_code || '').toUpperCase()) {
        return res.status(403).json({ error: 'Valid invite code required to join this private meet.' });
      }
    }

    if (members.length >= meet.max_members) {
      return res.status(409).json({ error: 'This group meet has reached its member limit.' });
    }

    await db.joinGroupMeet(meet.id, req.userId);

    const io = req.app.get('io');
    if (io) io.emit('meets:update', { meetId: meet.id });

    res.json({ joined: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/leave', requireAuth, async (req, res) => {
  try {
    const meet = await db.getGroupMeetById(req.params.id);
    if (!meet) return res.status(404).json({ error: 'Group meet not found.' });
    await db.leaveGroupMeet(meet.id, req.userId);

    const io = req.app.get('io');
    if (io) io.emit('meets:update', { meetId: meet.id });

    res.json({ left: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const meet = await db.getGroupMeetById(req.params.id);
    if (!meet) return res.status(404).json({ error: 'Group meet not found.' });
    if (meet.creator_id !== req.userId) {
      return res.status(403).json({ error: 'Only the host can cancel this group meet.' });
    }
    await db.deleteGroupMeet(meet.id);

    const io = req.app.get('io');
    if (io) io.emit('meets:update', { meetId: meet.id });

    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;


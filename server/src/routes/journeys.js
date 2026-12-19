import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth, sanitizeUser } from '../auth.js';
import {
  distanceMeters,
  estimateWalkMinutes,
  findLandmarkByName,
  formatDistance,
  routeMatchScore,
} from '../utils/geo.js';

const router = Router();

// Note encoding helper keeps comfort filters working on existing Supabase schema
// without requiring any extra ALTER TABLE migrations.
function encodeComfortTag(note = '', comfort = 'any') {
  const clean = String(note || '').replace(/^\s*\[(same-hostel|women-only)\]\s*/i, '').trim();
  if (comfort === 'same_hostel') return `[same-hostel] ${clean}`.trim();
  if (comfort === 'women_only') return `[women-only] ${clean}`.trim();
  return clean;
}

function parseComfortTag(rawNote = '') {
  const str = String(rawNote || '');
  const m = str.match(/^\s*\[(same-hostel|women-only)\]\s*(.*)$/i);
  if (!m) return { comfort: 'any', cleanNote: str };
  return {
    comfort: m[1].toLowerCase() === 'same-hostel' ? 'same_hostel' : 'women_only',
    cleanNote: m[2] || '',
  };
}

function decorateJourney(j) {
  if (!j) return null;
  const dist = distanceMeters(j.start_lat, j.start_lng, j.end_lat, j.end_lng);
  const { comfort, cleanNote } = parseComfortTag(j.note);
  return {
    ...j,
    privacyLabel: j.visibility === 'friends' ? 'private' : 'public',
    comfortFilter: comfort,
    note: cleanNote,
    routeDistanceMeters: dist,
    routeDistanceLabel: formatDistance(dist),
    estimatedMinutes: estimateWalkMinutes(dist),
  };
}

function getFriendIds(friendships, userId) {
  const set = new Set();
  for (const f of friendships) {
    if (f.status !== 'accepted') continue;
    if (f.requester_id === userId) set.add(f.addressee_id);
    if (f.addressee_id === userId) set.add(f.requester_id);
  }
  return set;
}

// Get current user's active/matched journey + history
router.get('/me', requireAuth, async (req, res) => {
  try {
    const journeys = await db.listJourneys({ userId: req.userId });
    const active = journeys.find((j) => j.status === 'active' || j.status === 'matched') || null;
    const history = journeys
      .filter((j) => j.status !== 'active' && j.status !== 'matched')
      .slice(0, 10)
      .map(decorateJourney);
    res.json({ active: decorateJourney(active), history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Unified Guided-Flow Feed for Dashboard:
// - myActiveJourney + offers (nearest people who clicked "Accept") + matchedBuddy
// - friendJourneys: Public & Private journeys from connected Friends
// - publicAreaJourneys: Public journeys from NEW (non-friend) students
router.get('/feed', requireAuth, async (req, res) => {
  try {
    const [users, journeys, friendships, walkReqs, me] = await Promise.all([
      db.listUsers(),
      db.listJourneys(),
      db.listFriendships(),
      db.listWalkRequests(),
      db.getUserById(req.userId),
    ]);

    const refLat =
      req.query.lat != null && req.query.lat !== '' ? Number(req.query.lat) : me?.last_lat;
    const refLng =
      req.query.lng != null && req.query.lng !== '' ? Number(req.query.lng) : me?.last_lng;

    const userMap = new Map(users.map((u) => [u.id, u]));
    const friendIds = getFriendIds(friendships, req.userId);

    const activeOrMatched = journeys.filter((j) => j.status === 'active' || j.status === 'matched');
    const rawMyJourney = activeOrMatched.find((j) => j.user_id === req.userId) || null;
    const myActiveJourney = decorateJourney(rawMyJourney);

    // Build offers list (people who clicked "Accept" on my journey)
    let offers = [];
    let matchedBuddy = null;
    if (rawMyJourney) {
      const reqsForMyJourney = walkReqs.filter(
        (r) => r.journey_id === rawMyJourney.id && r.to_user_id === req.userId
      );
      offers = reqsForMyJourney
        .filter((r) => r.status === 'pending')
        .map((r) => {
          const u = userMap.get(r.from_user_id);
          if (!u) return null;
          const dist = distanceMeters(rawMyJourney.start_lat, rawMyJourney.start_lng, u.last_lat, u.last_lng);
          return {
            requestId: r.id,
            message: r.message,
            created_at: r.created_at,
            isFriend: friendIds.has(u.id),
            user: sanitizeUser(u),
            distanceMeters: dist,
            distanceLabel: formatDistance(dist),
          };
        })
        .filter(Boolean);

      const confirmedReq = reqsForMyJourney.find((r) => r.status === 'accepted');
      if (confirmedReq && userMap.get(confirmedReq.from_user_id)) {
        matchedBuddy = {
          requestId: confirmedReq.id,
          isFriend: friendIds.has(confirmedReq.from_user_id),
          user: sanitizeUser(userMap.get(confirmedReq.from_user_id)),
        };
      }
    }

    // Also check if *I* was confirmed on someone else's journey!
    const confirmedAsResponder = walkReqs.find(
      (r) => r.from_user_id === req.userId && r.status === 'accepted' && r.journey_id
    );
    let joinedJourneyMatch = null;
    if (confirmedAsResponder) {
      const targetJ = activeOrMatched.find((j) => j.id === confirmedAsResponder.journey_id);
      if (targetJ) {
        joinedJourneyMatch = {
          requestId: confirmedAsResponder.id,
          journey: decorateJourney(targetJ),
          owner: sanitizeUser(userMap.get(targetJ.user_id)),
          isFriend: friendIds.has(targetJ.user_id),
        };
      }
    }

    const buildCard = (j) => {
      const owner = userMap.get(j.user_id);
      if (!owner) return null;
      const isFriend = friendIds.has(owner.id);
      const dec = decorateJourney(j);

      // Private journey ('friends') visible ONLY to connected friends
      if (j.visibility === 'friends' && !isFriend) return null;

      // Check friendship state
      const fr = friendships.find(
        (f) =>
          (f.requester_id === req.userId && f.addressee_id === owner.id) ||
          (f.requester_id === owner.id && f.addressee_id === req.userId)
      );

      // Check if I already clicked Accept on this journey
      const myOffer = walkReqs.find(
        (r) => r.journey_id === j.id && r.from_user_id === req.userId && r.to_user_id === owner.id
      );

      const dist = distanceMeters(refLat, refLng, j.start_lat, j.start_lng);
      const matchScore = myActiveJourney ? routeMatchScore(myActiveJourney, j) : null;
      const sameHostel =
        Boolean(me?.hostel && owner.hostel && me.hostel.toLowerCase() === owner.hostel.toLowerCase());

      return {
        journey: dec,
        owner: sanitizeUser(owner),
        isFriend,
        sameHostel,
        friendshipStatus: fr ? fr.status : 'none',
        friendshipDirection: fr ? (fr.requester_id === req.userId ? 'outgoing' : 'incoming') : null,
        myOfferStatus: myOffer ? myOffer.status : null, // null | 'pending' | 'accepted' | 'declined'
        myOfferId: myOffer ? myOffer.id : null,
        distanceMeters: dist,
        distanceLabel: formatDistance(dist),
        walkMinutesAway: estimateWalkMinutes(dist),
        routeMatchScore: matchScore,
      };
    };

    const otherActive = activeOrMatched
      .filter((j) => j.user_id !== req.userId && j.status === 'active')
      .map(buildCard)
      .filter(Boolean)
      .sort((a, b) => (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999));

    const friendJourneys = otherActive.filter((c) => c.isFriend);
    const publicAreaJourneys = otherActive.filter((c) => !c.isFriend && c.journey.visibility === 'campus');

    res.json({
      myActiveJourney,
      offers,
      matchedBuddy,
      joinedJourneyMatch,
      friendJourneys,
      publicAreaJourneys,
      connectedFriendCount: friendIds.size,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start a new journey (Step 1: Start -> End + Public/Private + Comfort)
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      start_name,
      start_lat,
      start_lng,
      end_name,
      end_lat,
      end_lng,
      note,
      pace,
      visibility, // accepts 'public'/'campus' or 'private'/'friends'
      comfort_filter, // 'any' | 'same_hostel' | 'women_only'
    } = req.body || {};

    if (!start_name || !end_name) {
      return res.status(400).json({ error: 'Both start and end locations are required.' });
    }

    const startPreset = findLandmarkByName(start_name);
    const endPreset = findLandmarkByName(end_name);
    const sLat = start_lat != null ? Number(start_lat) : startPreset?.lat;
    const sLng = start_lng != null ? Number(start_lng) : startPreset?.lng;
    const eLat = end_lat != null ? Number(end_lat) : endPreset?.lat;
    const eLng = end_lng != null ? Number(end_lng) : endPreset?.lng;

    if ([sLat, sLng, eLat, eLng].some((v) => v == null || Number.isNaN(v))) {
      return res.status(400).json({ error: 'Please select valid start and end coordinates.' });
    }

    const dbVisibility =
      visibility === 'private' || visibility === 'friends' ? 'friends' : 'campus';

    const encodedNote = encodeComfortTag(note, comfort_filter || 'any');

    const journey = await db.createJourney({
      user_id: req.userId,
      start_name: start_name.trim(),
      start_lat: sLat,
      start_lng: sLng,
      end_name: end_name.trim(),
      end_lat: eLat,
      end_lng: eLng,
      note: encodedNote,
      pace: ['relaxed', 'normal', 'brisk'].includes(pace) ? pace : 'normal',
      visibility: dbVisibility,
    });

    await db.updateUser(req.userId, {
      last_lat: sLat,
      last_lng: sLng,
      last_location_name: start_name.trim(),
      is_roaming: true,
      roaming_note: `Walking from ${start_name.trim()} to ${end_name.trim()}`,
      last_seen_at: new Date().toISOString(),
    });

    const enriched = decorateJourney(journey);
    const io = req.app.get('io');
    if (io) io.emit('journey:update', { journey: enriched });

    res.status(201).json({ journey: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Nearest person clicks "Accept" on a journey request (creates an offer for the sender to confirm)
router.post('/:id/accept', requireAuth, async (req, res) => {
  try {
    const journey = await db.getJourneyById(req.params.id);
    if (!journey) return res.status(404).json({ error: 'Journey not found.' });
    if (journey.status !== 'active') {
      return res.status(409).json({ error: 'This journey is no longer open for new buddies.' });
    }
    if (journey.user_id === req.userId) {
      return res.status(400).json({ error: 'You cannot accept your own journey.' });
    }

    // Enforce Private = Friends only
    if (journey.visibility === 'friends') {
      const friendships = await db.listFriendships();
      const friendIds = getFriendIds(friendships, req.userId);
      if (!friendIds.has(journey.user_id)) {
        return res.status(403).json({ error: 'This is a private journey visible only to friends.' });
      }
    }

    const existingReqs = await db.listWalkRequests();
    const dup = existingReqs.find(
      (r) => r.journey_id === journey.id && r.from_user_id === req.userId && r.to_user_id === journey.user_id
    );
    if (dup) {
      return res.json({ alreadyAccepted: true, offer: dup });
    }

    const message =
      String(req.body?.message || '').trim() ||
      `I can walk with you from ${journey.start_name} to ${journey.end_name}!`;

    const offer = await db.createWalkRequest({
      from_user_id: req.userId,
      to_user_id: journey.user_id,
      journey_id: journey.id,
      message,
    });

    const me = sanitizeUser(await db.getUserById(req.userId));
    const io = req.app.get('io');
    if (io) {
      io.emit('journey:offer', { journeyId: journey.id, ownerId: journey.user_id, offer, fromUser: me });
      io.emit('journey:update', { journeyId: journey.id });
    }

    res.status(201).json({ offer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Journey Sender picks & confirms ONE accepted person from the offers list
router.post('/:id/confirm', requireAuth, async (req, res) => {
  try {
    const { requestId } = req.body || {};
    if (!requestId) return res.status(400).json({ error: 'requestId is required.' });

    const journey = await db.getJourneyById(req.params.id);
    if (!journey) return res.status(404).json({ error: 'Journey not found.' });
    if (journey.user_id !== req.userId) {
      return res.status(403).json({ error: 'Only the journey owner can confirm a walking buddy.' });
    }

    const allReqs = await db.listWalkRequests();
    const chosen = allReqs.find(
      (r) => r.id === requestId && r.journey_id === journey.id && r.to_user_id === req.userId
    );
    if (!chosen) return res.status(404).json({ error: 'Accepted offer not found.' });

    // Confirm chosen buddy
    await db.updateWalkRequest(chosen.id, { status: 'accepted' });

    // Decline all other pending offers on this journey
    for (const r of allReqs) {
      if (r.journey_id === journey.id && r.id !== chosen.id && r.status === 'pending') {
        await db.updateWalkRequest(r.id, { status: 'declined' });
      }
    }

    const updatedJourney = await db.updateJourney(journey.id, { status: 'matched' });
    const buddy = sanitizeUser(await db.getUserById(chosen.from_user_id));

    const io = req.app.get('io');
    if (io) {
      io.emit('journey:matched', {
        journeyId: journey.id,
        ownerId: req.userId,
        buddyId: chosen.from_user_id,
      });
      io.emit('journey:update', { journeyId: journey.id });
    }

    res.json({ journey: decorateJourney(updatedJourney), matchedBuddy: buddy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// "Reached Hostel Safely" check-in button
router.post('/:id/safe-arrival', requireAuth, async (req, res) => {
  try {
    const journey = await db.getJourneyById(req.params.id);
    if (!journey) return res.status(404).json({ error: 'Journey not found.' });
    if (journey.user_id !== req.userId) {
      return res.status(403).json({ error: 'Only the journey owner can mark safe arrival.' });
    }

    const updated = await db.updateJourney(journey.id, {
      status: 'completed',
      ended_at: new Date().toISOString(),
    });
    const me = await db.updateUser(req.userId, {
      is_roaming: false,
      roaming_note: `Reached ${journey.end_name} safely!`,
      last_lat: journey.end_lat,
      last_lng: journey.end_lng,
      last_location_name: journey.end_name,
      last_seen_at: new Date().toISOString(),
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('safety:arrived', {
        user: sanitizeUser(me),
        destination: journey.end_name,
        timestamp: new Date().toISOString(),
      });
      io.emit('journey:update', { journeyId: journey.id });
    }

    res.json({ ok: true, journey: decorateJourney(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Emergency SOS alert broadcast to connected friends
router.post('/sos', requireAuth, async (req, res) => {
  try {
    const me = await db.getUserById(req.userId);
    const lat = req.body?.lat != null ? Number(req.body.lat) : me?.last_lat;
    const lng = req.body?.lng != null ? Number(req.body.lng) : me?.last_lng;
    const locationLabel = req.body?.locationLabel || me?.last_location_name || 'Campus Location';

    const mapUrl =
      lat != null && lng != null
        ? `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`
        : 'https://www.openstreetmap.org';

    const friendships = await db.listFriendships();
    const friendIds = [...getFriendIds(friendships, req.userId)];

    const alertText = `🚨 SOS ALERT from ${me?.name || 'A friend'} near ${locationLabel}. Live GPS: ${mapUrl}`;

    // Deliver persistent direct chat alert to connected friends (first 5)
    for (const fid of friendIds.slice(0, 5)) {
      const roomId = [String(req.userId), String(fid)].sort().join('__');
      await db.createMessage({
        room_type: 'direct',
        room_id: roomId,
        sender_id: req.userId,
        content: alertText,
      });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('safety:sos', {
        fromUser: sanitizeUser(me),
        friendIds,
        lat,
        lng,
        locationLabel,
        mapUrl,
        timestamp: new Date().toISOString(),
      });
    }

    res.json({ ok: true, notifiedCount: friendIds.length, mapUrl, alertText });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Complete or cancel a journey
router.patch('/:id/status', requireAuth, async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['completed', 'cancelled', 'matched'].includes(status)) {
      return res.status(400).json({ error: 'Invalid journey status.' });
    }
    const existing = await db.getJourneyById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Journey not found.' });
    if (existing.user_id !== req.userId) {
      return res.status(403).json({ error: 'You can only update your own journeys.' });
    }
    const updated = await db.updateJourney(existing.id, {
      status,
      ended_at: status === 'matched' ? null : new Date().toISOString(),
    });
    if (status === 'completed' || status === 'cancelled') {
      await db.updateUser(req.userId, { is_roaming: false, roaming_note: '' });
    }
    const io = req.app.get('io');
    if (io) io.emit('journey:update', { journey: decorateJourney(updated) });
    res.json({ journey: decorateJourney(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Find nearest friends & new students (used by Discover page & map)
router.get('/nearest', requireAuth, async (req, res) => {
  try {
    const [users, journeys, friendships, me] = await Promise.all([
      db.listUsers(),
      db.listJourneys({ status: 'active' }),
      db.listFriendships(),
      db.getUserById(req.userId),
    ]);

    const refLat =
      req.query.lat != null && req.query.lat !== '' ? Number(req.query.lat) : me?.last_lat;
    const refLng =
      req.query.lng != null && req.query.lng !== '' ? Number(req.query.lng) : me?.last_lng;
    const maxRadius = req.query.radius ? Number(req.query.radius) : null;
    const scope = String(req.query.scope || 'all');

    const myJourney = journeys.find((j) => j.user_id === req.userId) || null;
    const friendIds = getFriendIds(friendships, req.userId);
    const activeJourneyByUser = new Map();
    for (const j of journeys) activeJourneyByUser.set(j.user_id, j);

    let candidates = users
      .filter((u) => u.id !== req.userId)
      .map((u) => {
        const journey = activeJourneyByUser.get(u.id) || null;
        const isFriend = friendIds.has(u.id);
        const visibleJourney =
          journey && (journey.visibility === 'campus' || isFriend) ? decorateJourney(journey) : null;

        const targetLat = visibleJourney ? visibleJourney.start_lat : u.last_lat;
        const targetLng = visibleJourney ? visibleJourney.start_lng : u.last_lng;
        const dist = distanceMeters(refLat, refLng, targetLat, targetLng);
        const matchScore = myJourney && visibleJourney ? routeMatchScore(myJourney, visibleJourney) : null;

        const fr = friendships.find(
          (f) =>
            (f.requester_id === req.userId && f.addressee_id === u.id) ||
            (f.requester_id === u.id && f.addressee_id === req.userId)
        );

        return {
          user: sanitizeUser(u),
          isFriend,
          friendshipStatus: fr ? fr.status : 'none',
          friendshipId: fr ? fr.id : null,
          friendshipDirection: fr ? (fr.requester_id === req.userId ? 'outgoing' : 'incoming') : null,
          activeJourney: visibleJourney,
          distanceMeters: dist,
          distanceLabel: formatDistance(dist),
          walkMinutesAway: estimateWalkMinutes(dist),
          routeMatchScore: matchScore,
          isWalkingAlone: Boolean(visibleJourney) || Boolean(u.is_roaming),
        };
      });

    if (scope === 'friends') candidates = candidates.filter((c) => c.isFriend);
    if (scope === 'new') candidates = candidates.filter((c) => !c.isFriend);
    if (scope === 'active') candidates = candidates.filter((c) => c.isWalkingAlone);
    if (maxRadius && Number.isFinite(maxRadius)) {
      candidates = candidates.filter((c) => c.distanceMeters == null || c.distanceMeters <= maxRadius);
    }

    candidates.sort((a, b) => {
      if (a.isWalkingAlone !== b.isWalkingAlone) return a.isWalkingAlone ? -1 : 1;
      if ((b.routeMatchScore ?? -1) !== (a.routeMatchScore ?? -1) && myJourney) {
        return (b.routeMatchScore ?? -1) - (a.routeMatchScore ?? -1);
      }
      return (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999);
    });

    res.json({ reference: { lat: refLat, lng: refLng }, myJourney: decorateJourney(myJourney), results: candidates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

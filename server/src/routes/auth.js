import { Router } from 'express';
import { db } from '../db/index.js';
import { hashPassword, requireAuth, sanitizeUser, signToken, verifyPassword } from '../auth.js';
import { CAMPUS_LOCATIONS, HOSTELS } from '../utils/geo.js';

const router = Router();
const AVATAR_COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#60a5fa', '#2dd4bf'];

router.post('/register', async (req, res) => {
  try {
    const { email, password, name, hostel, department, year, phone, bio } = req.body || {};
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const existing = await db.getUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // Default initial campus coordinates slightly offset so new users appear cleanly on map
    const base = CAMPUS_LOCATIONS[0];
    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const user = await db.createUser({
      email,
      password_hash: hashPassword(password),
      name,
      hostel: hostel || HOSTELS[0],
      department: department || 'Computer Science',
      year: year || '1st Year',
      phone: phone || '',
      bio: bio || '',
      avatar_color: color,
      is_roaming: false,
      last_lat: base.lat + (Math.random() - 0.5) * 0.0012,
      last_lng: base.lng + (Math.random() - 0.5) * 0.0012,
      last_location_name: base.name,
    });

    const token = signToken(user);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = await db.getUserByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const updated = await db.updateUser(user.id, { last_seen_at: new Date().toISOString() });
    const token = signToken(updated || user);
    res.json({ token, user: sanitizeUser(updated || user) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Login failed.' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await db.getUserById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const allowed = ['name', 'hostel', 'department', 'year', 'phone', 'bio', 'is_roaming', 'roaming_note', 'last_location_name'];
    const patch = {};
    for (const key of allowed) {
      if (req.body && req.body[key] !== undefined) {
        patch[key] = req.body[key];
      }
    }
    patch.last_seen_at = new Date().toISOString();
    const updated = await db.updateUser(req.userId, patch);
    if (!updated) return res.status(404).json({ error: 'User not found.' });

    const io = req.app.get('io');
    if (io) io.emit('presence:update', { user: sanitizeUser(updated) });

    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Public helper for login page demo buttons (safe metadata only)
router.get('/demo-accounts', async (_req, res) => {
  try {
    const users = await db.listUsers();
    const demoEmails = ['aarav@winterbuddy.edu', 'meera@winterbuddy.edu', 'kabir@winterbuddy.edu'];
    const demos = users
      .filter((u) => demoEmails.includes(u.email.toLowerCase()))
      .map((u) => ({
        name: u.name,
        email: u.email,
        hostel: u.hostel,
        year: u.year,
        avatar_color: u.avatar_color,
      }));
    res.json({ demos, hintPassword: demos.length ? 'winter123' : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;


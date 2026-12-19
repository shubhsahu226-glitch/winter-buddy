import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { hashPassword } from '../auth.js';
import { generateInviteCode } from '../utils/geo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function uid(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID()}`;
}

function futureIso(minutesFromNow) {
  return new Date(Date.now() + minutesFromNow * 60 * 1000).toISOString();
}

function pastIso(minutesAgo) {
  return new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
}

function createSeedData() {
  const demoPass = hashPassword('winter123');
  const now = new Date().toISOString();

  const users = [
    {
      id: 'user-aarav',
      email: 'aarav@winterbuddy.edu',
      password_hash: demoPass,
      name: 'Aarav Sharma',
      hostel: 'Aurora Hostel (North)',
      department: 'Computer Science',
      year: '3rd Year',
      phone: '+91 98100 11223',
      bio: 'Night owl at the Central Library. Always down for hot chai before walking back!',
      avatar_color: '#38bdf8',
      is_roaming: true,
      roaming_note: 'Packing up near Central Library gate, heading toward Aurora in 10 mins.',
      last_lat: 28.5457,
      last_lng: 77.1914,
      last_location_name: 'Central Library',
      last_seen_at: pastIso(2),
      created_at: pastIso(4000),
    },
    {
      id: 'user-meera',
      email: 'meera@winterbuddy.edu',
      password_hash: demoPass,
      name: 'Meera Nair',
      hostel: 'Pinewood Hostel',
      department: 'Architecture',
      year: '2nd Year',
      phone: '+91 98100 22334',
      bio: 'Studio runs late every winter. Looking for friendly company through the foggy lane.',
      avatar_color: '#a78bfa',
      is_roaming: true,
      roaming_note: 'Grabbing ginger tea at Night Canteen — walking to Pinewood soon.',
      last_lat: 28.5462,
      last_lng: 77.193,
      last_location_name: 'Night Canteen & Cafe',
      last_seen_at: pastIso(1),
      created_at: pastIso(3800),
    },
    {
      id: 'user-kabir',
      email: 'kabir@winterbuddy.edu',
      password_hash: demoPass,
      name: 'Kabir Verma',
      hostel: 'Aurora Hostel (North)',
      department: 'Mechanical Engineering',
      year: '4th Year',
      phone: '+91 98100 33445',
      bio: 'Campus running club lead. Happy to walk anyone back safely in thick fog.',
      avatar_color: '#34d399',
      is_roaming: true,
      roaming_note: 'Walking around Student Activity Center after badminton.',
      last_lat: 28.5469,
      last_lng: 77.1944,
      last_location_name: 'Student Activity Center',
      last_seen_at: pastIso(3),
      created_at: pastIso(3500),
    },
    {
      id: 'user-ananya',
      email: 'ananya@winterbuddy.edu',
      password_hash: demoPass,
      name: 'Ananya Sen',
      hostel: 'Frost Valley Hostel',
      department: 'Data Science',
      year: '1st Year',
      phone: '+91 98100 44556',
      bio: 'First winter on campus! Would love buddies for evening library walks.',
      avatar_color: '#f472b6',
      is_roaming: false,
      roaming_note: 'Finishing an assignment in CS Block.',
      last_lat: 28.5445,
      last_lng: 77.1905,
      last_location_name: 'Innovation & CS Block',
      last_seen_at: pastIso(4),
      created_at: pastIso(3100),
    },
    {
      id: 'user-rohan',
      email: 'rohan@winterbuddy.edu',
      password_hash: demoPass,
      name: 'Rohan Kulkarni',
      hostel: 'Maple Residency',
      department: 'Electrical Engineering',
      year: '3rd Year',
      phone: '+91 98100 55667',
      bio: 'Usually carries an extra flashlight & headphones. Brisk walker!',
      avatar_color: '#fbbf24',
      is_roaming: true,
      roaming_note: 'Roaming near Grand Auditorium waiting for someone heading to Maple.',
      last_lat: 28.5451,
      last_lng: 77.1937,
      last_location_name: 'Grand Auditorium',
      last_seen_at: pastIso(2),
      created_at: pastIso(2900),
    },
    {
      id: 'user-diya',
      email: 'diya@winterbuddy.edu',
      password_hash: demoPass,
      name: 'Diya Patel',
      hostel: 'Pinewood Hostel',
      department: 'Biotechnology',
      year: '2nd Year',
      phone: '+91 98100 66778',
      bio: 'Late lab shifts almost every night. Music + winter mist walks.',
      avatar_color: '#60a5fa',
      is_roaming: false,
      roaming_note: 'Waiting near Main Gate for cab/buddy.',
      last_lat: 28.5476,
      last_lng: 77.1921,
      last_location_name: 'Main Gate (Gate 1)',
      last_seen_at: pastIso(7),
      created_at: pastIso(2600),
    },
  ];

  const journeys = [
    {
      id: 'jrn-meera-1',
      user_id: 'user-meera',
      start_name: 'Night Canteen & Cafe',
      start_lat: 28.5463,
      start_lng: 77.1931,
      end_name: 'Pinewood Hostel',
      end_lat: 28.5472,
      end_lng: 77.1879,
      status: 'active',
      note: 'Leaving right after my cup of masala chai! Taking the well-lit fountain lane.',
      pace: 'relaxed',
      visibility: 'campus',
      started_at: pastIso(6),
      ended_at: null,
    },
    {
      id: 'jrn-kabir-1',
      user_id: 'user-kabir',
      start_name: 'Student Activity Center',
      start_lat: 28.5468,
      start_lng: 77.1945,
      end_name: 'Aurora Hostel (North)',
      end_lat: 28.5484,
      end_lng: 77.1961,
      status: 'active',
      note: 'Heading straight back to Aurora. Have a strong torch for the foggy bend.',
      pace: 'normal',
      visibility: 'campus',
      started_at: pastIso(4),
      ended_at: null,
    },
    {
      id: 'jrn-ananya-1',
      user_id: 'user-ananya',
      start_name: 'Innovation & CS Block',
      start_lat: 28.5444,
      start_lng: 77.1904,
      end_name: 'Frost Valley Hostel',
      end_lat: 28.5419,
      end_lng: 77.1895,
      status: 'active',
      note: 'Fog feels thick tonight — would love a walking partner.',
      pace: 'relaxed',
      visibility: 'campus',
      started_at: pastIso(3),
      ended_at: null,
    },
    {
      id: 'jrn-rohan-1',
      user_id: 'user-rohan',
      start_name: 'Grand Auditorium',
      start_lat: 28.5449,
      start_lng: 77.1938,
      end_name: 'Maple Residency',
      end_lat: 28.5426,
      end_lng: 77.1964,
      status: 'active',
      note: 'Quick walk past Sports Complex. Open to joining anyone halfway.',
      pace: 'brisk',
      visibility: 'campus',
      started_at: pastIso(5),
      ended_at: null,
    },
  ];

  // Aarav is already friends with Meera, Kabir, and Rohan.
  // Ananya sent a pending friend request to Aarav so inbox works right away.
  const friendships = [
    {
      id: 'fr-1',
      requester_id: 'user-aarav',
      addressee_id: 'user-meera',
      status: 'accepted',
      created_at: pastIso(1200),
    },
    {
      id: 'fr-2',
      requester_id: 'user-aarav',
      addressee_id: 'user-kabir',
      status: 'accepted',
      created_at: pastIso(1000),
    },
    {
      id: 'fr-3',
      requester_id: 'user-rohan',
      addressee_id: 'user-aarav',
      status: 'accepted',
      created_at: pastIso(800),
    },
    {
      id: 'fr-4',
      requester_id: 'user-ananya',
      addressee_id: 'user-aarav',
      status: 'pending',
      created_at: pastIso(35),
    },
  ];

  const walk_requests = [
    {
      id: 'wr-1',
      from_user_id: 'user-kabir',
      to_user_id: 'user-aarav',
      journey_id: 'jrn-kabir-1',
      message: 'Hey Aarav! Also heading to Aurora Hostel — wanna meet at the fountain lane?',
      status: 'pending',
      created_at: pastIso(4),
    },
  ];

  const group_meets = [
    {
      id: 'meet-lib-aurora',
      creator_id: 'user-kabir',
      title: 'Late Library → Aurora Fog Walk',
      description: 'Nightly buddy walk leaving together from Central Library steps. Flashlights welcome!',
      meet_point: 'Central Library',
      meet_lat: 28.5456,
      meet_lng: 77.1912,
      destination: 'Aurora Hostel (North)',
      dest_lat: 28.5484,
      dest_lng: 77.1961,
      scheduled_for: futureIso(25),
      visibility: 'public',
      invite_code: null,
      max_members: 10,
      tags: ['Library', 'Safety Walk', 'Aurora'],
      created_at: pastIso(90),
    },
    {
      id: 'meet-chai-pine',
      creator_id: 'user-meera',
      title: 'Chai & Walk to Pinewood',
      description: 'Quick hot chai break at Night Canteen followed by a chill stroll past the amphitheatre.',
      meet_point: 'Night Canteen & Cafe',
      meet_lat: 28.5463,
      meet_lng: 77.1931,
      destination: 'Pinewood Hostel',
      dest_lat: 28.5472,
      dest_lng: 77.1879,
      scheduled_for: futureIso(50),
      visibility: 'public',
      invite_code: null,
      max_members: 8,
      tags: ['Chai', 'Relaxed', 'Pinewood'],
      created_at: pastIso(70),
    },
    {
      id: 'meet-private-snow',
      creator_id: 'user-aarav',
      title: 'CS Study Crew Midnight Return',
      description: 'Private group walk for our project squad after demo practice. Share code to join!',
      meet_point: 'Innovation & CS Block',
      meet_lat: 28.5444,
      meet_lng: 77.1904,
      destination: 'Aurora Hostel (North)',
      dest_lat: 28.5484,
      dest_lng: 77.1961,
      scheduled_for: futureIso(95),
      visibility: 'private',
      invite_code: 'WB-SNOW24',
      max_members: 6,
      tags: ['Study Group', 'Private', 'Midnight'],
      created_at: pastIso(60),
    },
    {
      id: 'meet-sports-maple',
      creator_id: 'user-rohan',
      title: 'Post-Gym Group Return (Maple)',
      description: 'Walking out together from Indoor Sports Complex via the floodlit main avenue.',
      meet_point: 'Indoor Sports Complex',
      meet_lat: 28.5432,
      meet_lng: 77.1949,
      destination: 'Maple Residency',
      dest_lat: 28.5426,
      dest_lng: 77.1964,
      scheduled_for: futureIso(130),
      visibility: 'public',
      invite_code: null,
      max_members: 12,
      tags: ['Fitness', 'Brisk', 'Maple'],
      created_at: pastIso(45),
    },
  ];

  const group_meet_members = [
    { meet_id: 'meet-lib-aurora', user_id: 'user-kabir', joined_at: pastIso(90) },
    { meet_id: 'meet-lib-aurora', user_id: 'user-ananya', joined_at: pastIso(40) },
    { meet_id: 'meet-chai-pine', user_id: 'user-meera', joined_at: pastIso(70) },
    { meet_id: 'meet-chai-pine', user_id: 'user-diya', joined_at: pastIso(30) },
    { meet_id: 'meet-private-snow', user_id: 'user-aarav', joined_at: pastIso(60) },
    { meet_id: 'meet-private-snow', user_id: 'user-meera', joined_at: pastIso(50) },
    { meet_id: 'meet-sports-maple', user_id: 'user-rohan', joined_at: pastIso(45) },
  ];

  const messages = [
    {
      id: 'msg-1',
      room_type: 'meet',
      room_id: 'meet-lib-aurora',
      sender_id: 'user-kabir',
      content: 'Hey everyone! Meeting right by the glowing Library portico lights at departure time.',
      created_at: pastIso(25),
    },
    {
      id: 'msg-2',
      room_type: 'meet',
      room_id: 'meet-lib-aurora',
      sender_id: 'user-ananya',
      content: 'Awesome, visibility outside looks pretty foggy. See you there!',
      created_at: pastIso(15),
    },
    {
      id: 'msg-3',
      room_type: 'meet',
      room_id: 'meet-private-snow',
      sender_id: 'user-meera',
      content: 'Got the invite code! I will wrap up slides in 15 mins.',
      created_at: pastIso(10),
    },
    {
      id: 'msg-4',
      room_type: 'direct',
      room_id: ['user-aarav', 'user-meera'].sort().join('__'),
      sender_id: 'user-meera',
      content: 'Are you still at Central Library? It got super foggy after 8 PM!',
      created_at: pastIso(8),
    },
    {
      id: 'msg-5',
      room_type: 'direct',
      room_id: ['user-aarav', 'user-meera'].sort().join('__'),
      sender_id: 'user-aarav',
      content: 'Yep! Wrapping up now — let us check the group meet or walk past the canteen.',
      created_at: now,
    },
  ];

  return {
    users,
    journeys,
    friendships,
    walk_requests,
    group_meets,
    group_meet_members,
    messages,
  };
}

let state = null;

function ensureLoaded() {
  if (state) return state;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      state = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      return state;
    } catch {
      console.warn('[localStore] Failed to parse db.json, recreating seed data.');
    }
  }
  state = createSeedData();
  persist();
  return state;
}

function persist() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf8');
}

export const localStore = {
  mode: 'local-json',

  // USERS
  async listUsers() {
    return [...ensureLoaded().users];
  },
  async getUserById(id) {
    return ensureLoaded().users.find((u) => u.id === id) || null;
  },
  async getUserByEmail(email) {
    const q = String(email || '').trim().toLowerCase();
    return ensureLoaded().users.find((u) => u.email.toLowerCase() === q) || null;
  },
  async createUser(data) {
    const db = ensureLoaded();
    const user = {
      id: uid('user'),
      email: data.email.trim().toLowerCase(),
      password_hash: data.password_hash,
      name: data.name.trim(),
      hostel: data.hostel || 'Aurora Hostel (North)',
      department: data.department || 'General Studies',
      year: data.year || '1st Year',
      phone: data.phone || '',
      bio: data.bio || '',
      avatar_color: data.avatar_color || '#38bdf8',
      is_roaming: Boolean(data.is_roaming),
      roaming_note: data.roaming_note || '',
      last_lat: data.last_lat ?? null,
      last_lng: data.last_lng ?? null,
      last_location_name: data.last_location_name || '',
      last_seen_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };
    db.users.push(user);
    persist();
    return user;
  },
  async updateUser(id, patch) {
    const db = ensureLoaded();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    db.users[idx] = { ...db.users[idx], ...patch };
    persist();
    return db.users[idx];
  },

  // JOURNEYS
  async listJourneys({ status = null, userId = null } = {}) {
    let rows = [...ensureLoaded().journeys];
    if (status) rows = rows.filter((j) => j.status === status);
    if (userId) rows = rows.filter((j) => j.user_id === userId);
    return rows.sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
  },
  async getJourneyById(id) {
    return ensureLoaded().journeys.find((j) => j.id === id) || null;
  },
  async createJourney(data) {
    const db = ensureLoaded();
    // Mark any prior active journey for this user as completed
    for (const j of db.journeys) {
      if (j.user_id === data.user_id && j.status === 'active') {
        j.status = 'completed';
        j.ended_at = new Date().toISOString();
      }
    }
    const journey = {
      id: uid('jrn'),
      user_id: data.user_id,
      start_name: data.start_name,
      start_lat: Number(data.start_lat),
      start_lng: Number(data.start_lng),
      end_name: data.end_name,
      end_lat: Number(data.end_lat),
      end_lng: Number(data.end_lng),
      status: 'active',
      note: data.note || '',
      pace: data.pace || 'normal',
      visibility: data.visibility || 'campus',
      started_at: new Date().toISOString(),
      ended_at: null,
    };
    db.journeys.push(journey);
    persist();
    return journey;
  },
  async updateJourney(id, patch) {
    const db = ensureLoaded();
    const idx = db.journeys.findIndex((j) => j.id === id);
    if (idx === -1) return null;
    db.journeys[idx] = { ...db.journeys[idx], ...patch };
    persist();
    return db.journeys[idx];
  },

  // FRIENDSHIPS
  async listFriendships() {
    return [...ensureLoaded().friendships];
  },
  async createFriendship({ requester_id, addressee_id }) {
    const db = ensureLoaded();
    const existing = db.friendships.find(
      (f) =>
        (f.requester_id === requester_id && f.addressee_id === addressee_id) ||
        (f.requester_id === addressee_id && f.addressee_id === requester_id)
    );
    if (existing) {
      if (existing.status === 'declined') {
        existing.requester_id = requester_id;
        existing.addressee_id = addressee_id;
        existing.status = 'pending';
        persist();
      }
      return existing;
    }
    const row = {
      id: uid('fr'),
      requester_id,
      addressee_id,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    db.friendships.push(row);
    persist();
    return row;
  },
  async updateFriendship(id, patch) {
    const db = ensureLoaded();
    const idx = db.friendships.findIndex((f) => f.id === id);
    if (idx === -1) return null;
    db.friendships[idx] = { ...db.friendships[idx], ...patch };
    persist();
    return db.friendships[idx];
  },
  async deleteFriendship(id) {
    const db = ensureLoaded();
    const before = db.friendships.length;
    db.friendships = db.friendships.filter((f) => f.id !== id);
    persist();
    return db.friendships.length < before;
  },

  // WALK REQUESTS
  async listWalkRequests() {
    return [...ensureLoaded().walk_requests].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
  },
  async getWalkRequestById(id) {
    return ensureLoaded().walk_requests.find((r) => r.id === id) || null;
  },
  async createWalkRequest(data) {
    const db = ensureLoaded();
    const row = {
      id: uid('wr'),
      from_user_id: data.from_user_id,
      to_user_id: data.to_user_id,
      journey_id: data.journey_id || null,
      message: data.message || '',
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    db.walk_requests.push(row);
    persist();
    return row;
  },
  async updateWalkRequest(id, patch) {
    const db = ensureLoaded();
    const idx = db.walk_requests.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    db.walk_requests[idx] = { ...db.walk_requests[idx], ...patch };
    persist();
    return db.walk_requests[idx];
  },

  // GROUP MEETS
  async listGroupMeets() {
    return [...ensureLoaded().group_meets].sort(
      (a, b) => new Date(a.scheduled_for) - new Date(b.scheduled_for)
    );
  },
  async getGroupMeetById(id) {
    return ensureLoaded().group_meets.find((m) => m.id === id) || null;
  },
  async getGroupMeetByInviteCode(code) {
    const normalized = String(code || '').trim().toUpperCase();
    return (
      ensureLoaded().group_meets.find(
        (m) => m.invite_code && m.invite_code.toUpperCase() === normalized
      ) || null
    );
  },
  async listGroupMeetMembers(meetId = null) {
    const rows = ensureLoaded().group_meet_members;
    return meetId ? rows.filter((m) => m.meet_id === meetId) : [...rows];
  },
  async createGroupMeet(data) {
    const db = ensureLoaded();
    const isPrivate = data.visibility === 'private';
    let inviteCode = null;
    if (isPrivate) {
      inviteCode = generateInviteCode();
      while (db.group_meets.some((m) => m.invite_code === inviteCode)) {
        inviteCode = generateInviteCode();
      }
    }
    const meet = {
      id: uid('meet'),
      creator_id: data.creator_id,
      title: data.title.trim(),
      description: data.description || '',
      meet_point: data.meet_point,
      meet_lat: Number(data.meet_lat),
      meet_lng: Number(data.meet_lng),
      destination: data.destination,
      dest_lat: Number(data.dest_lat),
      dest_lng: Number(data.dest_lng),
      scheduled_for: data.scheduled_for,
      visibility: isPrivate ? 'private' : 'public',
      invite_code: inviteCode,
      max_members: Number(data.max_members || 8),
      tags: Array.isArray(data.tags) ? data.tags : [],
      created_at: new Date().toISOString(),
    };
    db.group_meets.push(meet);
    db.group_meet_members.push({
      meet_id: meet.id,
      user_id: data.creator_id,
      joined_at: new Date().toISOString(),
    });
    persist();
    return meet;
  },
  async joinGroupMeet(meetId, userId) {
    const db = ensureLoaded();
    const exists = db.group_meet_members.some(
      (m) => m.meet_id === meetId && m.user_id === userId
    );
    if (!exists) {
      db.group_meet_members.push({
        meet_id: meetId,
        user_id: userId,
        joined_at: new Date().toISOString(),
      });
      persist();
    }
    return true;
  },
  async leaveGroupMeet(meetId, userId) {
    const db = ensureLoaded();
    db.group_meet_members = db.group_meet_members.filter(
      (m) => !(m.meet_id === meetId && m.user_id === userId)
    );
    persist();
    return true;
  },
  async deleteGroupMeet(meetId) {
    const db = ensureLoaded();
    db.group_meets = db.group_meets.filter((m) => m.id !== meetId);
    db.group_meet_members = db.group_meet_members.filter((m) => m.meet_id !== meetId);
    persist();
    return true;
  },

  // MESSAGES
  async listMessages(roomType, roomId) {
    return ensureLoaded()
      .messages.filter((m) => m.room_type === roomType && m.room_id === roomId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  },
  async createMessage({ room_type, room_id, sender_id, content }) {
    const db = ensureLoaded();
    const msg = {
      id: uid('msg'),
      room_type,
      room_id,
      sender_id,
      content: content.trim(),
      created_at: new Date().toISOString(),
    };
    db.messages.push(msg);
    persist();
    return msg;
  },
};


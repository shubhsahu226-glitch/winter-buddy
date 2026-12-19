import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';
import { generateInviteCode } from '../utils/geo.js';

let client = null;
function sb() {
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return client;
}

function unwrap(res, label) {
  if (res.error) throw new Error(`[Supabase:${label}] ${res.error.message}`);
  return res.data;
}

export const supabaseStore = {
  mode: 'supabase',

  async listUsers() {
    return unwrap(await sb().from('users').select('*'), 'listUsers') || [];
  },
  async getUserById(id) {
    const data = unwrap(await sb().from('users').select('*').eq('id', id).maybeSingle(), 'getUserById');
    return data || null;
  },
  async getUserByEmail(email) {
    const q = String(email || '').trim().toLowerCase();
    const data = unwrap(await sb().from('users').select('*').eq('email', q).maybeSingle(), 'getUserByEmail');
    return data || null;
  },
  async createUser(data) {
    const payload = {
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
    };
    return unwrap(await sb().from('users').insert(payload).select().single(), 'createUser');
  },
  async updateUser(id, patch) {
    return unwrap(await sb().from('users').update(patch).eq('id', id).select().maybeSingle(), 'updateUser');
  },

  async listJourneys({ status = null, userId = null } = {}) {
    let q = sb().from('journeys').select('*').order('started_at', { ascending: false });
    if (status) q = q.eq('status', status);
    if (userId) q = q.eq('user_id', userId);
    return unwrap(await q, 'listJourneys') || [];
  },
  async getJourneyById(id) {
    return unwrap(await sb().from('journeys').select('*').eq('id', id).maybeSingle(), 'getJourneyById');
  },
  async createJourney(data) {
    await sb()
      .from('journeys')
      .update({ status: 'completed', ended_at: new Date().toISOString() })
      .eq('user_id', data.user_id)
      .eq('status', 'active');
    const payload = {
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
    };
    return unwrap(await sb().from('journeys').insert(payload).select().single(), 'createJourney');
  },
  async updateJourney(id, patch) {
    return unwrap(await sb().from('journeys').update(patch).eq('id', id).select().maybeSingle(), 'updateJourney');
  },

  async listFriendships() {
    return unwrap(await sb().from('friendships').select('*'), 'listFriendships') || [];
  },
  async createFriendship({ requester_id, addressee_id }) {
    const existing = unwrap(
      await sb()
        .from('friendships')
        .select('*')
        .or(
          `and(requester_id.eq.${requester_id},addressee_id.eq.${addressee_id}),and(requester_id.eq.${addressee_id},addressee_id.eq.${requester_id})`
        )
        .maybeSingle(),
      'createFriendship:check'
    );
    if (existing) return existing;
    return unwrap(
      await sb()
        .from('friendships')
        .insert({ requester_id, addressee_id, status: 'pending' })
        .select()
        .single(),
      'createFriendship'
    );
  },
  async updateFriendship(id, patch) {
    return unwrap(await sb().from('friendships').update(patch).eq('id', id).select().maybeSingle(), 'updateFriendship');
  },
  async deleteFriendship(id) {
    unwrap(await sb().from('friendships').delete().eq('id', id), 'deleteFriendship');
    return true;
  },

  async listWalkRequests() {
    return (
      unwrap(
        await sb().from('walk_requests').select('*').order('created_at', { ascending: false }),
        'listWalkRequests'
      ) || []
    );
  },
  async getWalkRequestById(id) {
    return unwrap(await sb().from('walk_requests').select('*').eq('id', id).maybeSingle(), 'getWalkRequestById');
  },
  async createWalkRequest(data) {
    return unwrap(
      await sb()
        .from('walk_requests')
        .insert({
          from_user_id: data.from_user_id,
          to_user_id: data.to_user_id,
          journey_id: data.journey_id || null,
          message: data.message || '',
          status: 'pending',
        })
        .select()
        .single(),
      'createWalkRequest'
    );
  },
  async updateWalkRequest(id, patch) {
    return unwrap(
      await sb().from('walk_requests').update(patch).eq('id', id).select().maybeSingle(),
      'updateWalkRequest'
    );
  },

  async listGroupMeets() {
    return (
      unwrap(
        await sb().from('group_meets').select('*').order('scheduled_for', { ascending: true }),
        'listGroupMeets'
      ) || []
    );
  },
  async getGroupMeetById(id) {
    return unwrap(await sb().from('group_meets').select('*').eq('id', id).maybeSingle(), 'getGroupMeetById');
  },
  async getGroupMeetByInviteCode(code) {
    const normalized = String(code || '').trim().toUpperCase();
    return unwrap(
      await sb().from('group_meets').select('*').eq('invite_code', normalized).maybeSingle(),
      'getGroupMeetByInviteCode'
    );
  },
  async listGroupMeetMembers(meetId = null) {
    let q = sb().from('group_meet_members').select('*');
    if (meetId) q = q.eq('meet_id', meetId);
    return unwrap(await q, 'listGroupMeetMembers') || [];
  },
  async createGroupMeet(data) {
    const isPrivate = data.visibility === 'private';
    const payload = {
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
      invite_code: isPrivate ? generateInviteCode() : null,
      max_members: Number(data.max_members || 8),
      tags: Array.isArray(data.tags) ? data.tags : [],
    };
    const meet = unwrap(await sb().from('group_meets').insert(payload).select().single(), 'createGroupMeet');
    await this.joinGroupMeet(meet.id, data.creator_id);
    return meet;
  },
  async joinGroupMeet(meetId, userId) {
    await sb().from('group_meet_members').upsert({ meet_id: meetId, user_id: userId });
    return true;
  },
  async leaveGroupMeet(meetId, userId) {
    unwrap(
      await sb().from('group_meet_members').delete().eq('meet_id', meetId).eq('user_id', userId),
      'leaveGroupMeet'
    );
    return true;
  },
  async deleteGroupMeet(meetId) {
    unwrap(await sb().from('group_meets').delete().eq('id', meetId), 'deleteGroupMeet');
    return true;
  },

  async listMessages(roomType, roomId) {
    return (
      unwrap(
        await sb()
          .from('messages')
          .select('*')
          .eq('room_type', roomType)
          .eq('room_id', roomId)
          .order('created_at', { ascending: true }),
        'listMessages'
      ) || []
    );
  },
  async createMessage({ room_type, room_id, sender_id, content }) {
    return unwrap(
      await sb()
        .from('messages')
        .insert({ room_type, room_id, sender_id, content: content.trim() })
        .select()
        .single(),
      'createMessage'
    );
  },
};


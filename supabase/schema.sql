-- =====================================================================
-- Winter Buddy — Supabase (PostgreSQL) Schema
-- Run this SQL inside your Supabase Dashboard -> SQL Editor.
-- Compatible with both the Node.js backend (service_role key) and
-- optional direct Supabase client queries with Row Level Security.
-- =====================================================================

create extension if not exists "pgcrypto";

-- 1. Students / Accounts
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  name text not null,
  hostel text not null default 'Aurora Hostel',
  department text default 'Computer Science',
  year text default '2nd Year',
  phone text default '',
  bio text default '',
  avatar_color text default '#38bdf8',
  is_roaming boolean default false,
  roaming_note text default '',
  last_lat double precision,
  last_lng double precision,
  last_location_name text default '',
  last_seen_at timestamptz default now(),
  created_at timestamptz default now()
);

create index if not exists idx_users_roaming on public.users (is_roaming);
create index if not exists idx_users_coords on public.users (last_lat, last_lng);

-- 2. Active & Historical Journeys (Start -> End)
create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  start_name text not null,
  start_lat double precision not null,
  start_lng double precision not null,
  end_name text not null,
  end_lat double precision not null,
  end_lng double precision not null,
  status text not null default 'active' check (status in ('active', 'matched', 'completed', 'cancelled')),
  note text default '',
  pace text default 'normal' check (pace in ('relaxed', 'normal', 'brisk')),
  visibility text default 'campus' check (visibility in ('campus', 'friends')),
  started_at timestamptz default now(),
  ended_at timestamptz
);

create index if not exists idx_journeys_status on public.journeys (status);
create index if not exists idx_journeys_user on public.journeys (user_id);

-- 3. Friendships
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.users(id) on delete cascade,
  addressee_id uuid not null references public.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz default now(),
  unique (requester_id, addressee_id)
);

create index if not exists idx_friendships_pair on public.friendships (requester_id, addressee_id);

-- 4. Walk-Together Requests (between buddies on a journey or roaming)
create table if not exists public.walk_requests (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references public.users(id) on delete cascade,
  to_user_id uuid not null references public.users(id) on delete cascade,
  journey_id uuid references public.journeys(id) on delete set null,
  message text default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz default now()
);

create index if not exists idx_walk_requests_to on public.walk_requests (to_user_id, status);

-- 5. Group Meets (Public & Private)
create table if not exists public.group_meets (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text default '',
  meet_point text not null,
  meet_lat double precision not null,
  meet_lng double precision not null,
  destination text not null,
  dest_lat double precision not null,
  dest_lng double precision not null,
  scheduled_for timestamptz not null,
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  invite_code text unique,
  max_members integer not null default 8,
  tags text[] default array[]::text[],
  created_at timestamptz default now()
);

create index if not exists idx_group_meets_visibility on public.group_meets (visibility);
create index if not exists idx_group_meets_scheduled on public.group_meets (scheduled_for);

-- 6. Group Meet Members
create table if not exists public.group_meet_members (
  meet_id uuid not null references public.group_meets(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (meet_id, user_id)
);

-- 7. Messages (Direct Buddy Chat & Group Meet Chat)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_type text not null check (room_type in ('direct', 'meet')),
  room_id text not null,
  sender_id uuid not null references public.users(id) on delete cascade,
  content text not null,
  created_at timestamptz default now()
);

create index if not exists idx_messages_room on public.messages (room_type, room_id, created_at);

-- =====================================================================
-- Row Level Security (RLS)
-- Note: The Express backend connects with SUPABASE_SERVICE_ROLE_KEY which
-- bypasses RLS safely after verifying JWT auth & ownership in Node.js.
-- Enable RLS so direct anonymous client access stays locked down.
-- =====================================================================
alter table public.users enable row level security;
alter table public.journeys enable row level security;
alter table public.friendships enable row level security;
alter table public.walk_requests enable row level security;
alter table public.group_meets enable row level security;
alter table public.group_meet_members enable row level security;
alter table public.messages enable row level security;

create policy "Public read of public group meets"
  on public.group_meets for select
  using (visibility = 'public');


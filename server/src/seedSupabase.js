import { config } from './config.js';
import { hashPassword } from './auth.js';
import { supabaseStore } from './db/supabaseStore.js';

function futureIso(min) {
  return new Date(Date.now() + min * 60000).toISOString();
}

async function seed() {
  if (!config.useSupabase) {
    console.error('Supabase env vars are not configured.');
    process.exit(1);
  }

  const demoPass = hashPassword('winter123');
  const demoUsers = [
    {
      email: 'aarav@winterbuddy.edu',
      name: 'Aarav Sharma',
      hostel: 'Aurora Hostel (North)',
      department: 'Computer Science',
      year: '3rd Year',
      bio: 'Night owl at the Central Library. Always down for hot chai before walking back!',
      avatar_color: '#38bdf8',
      is_roaming: true,
      roaming_note: 'Packing up near Central Library gate, heading toward Aurora in 10 mins.',
      last_lat: 28.5457,
      last_lng: 77.1914,
      last_location_name: 'Central Library',
    },
    {
      email: 'meera@winterbuddy.edu',
      name: 'Meera Nair',
      hostel: 'Pinewood Hostel',
      department: 'Architecture',
      year: '2nd Year',
      bio: 'Studio runs late every winter. Looking for friendly company through the foggy lane.',
      avatar_color: '#a78bfa',
      is_roaming: true,
      roaming_note: 'Grabbing ginger tea at Night Canteen — walking to Pinewood soon.',
      last_lat: 28.5462,
      last_lng: 77.193,
      last_location_name: 'Night Canteen & Cafe',
    },
    {
      email: 'kabir@winterbuddy.edu',
      name: 'Kabir Verma',
      hostel: 'Aurora Hostel (North)',
      department: 'Mechanical Engineering',
      year: '4th Year',
      bio: 'Campus running club lead. Happy to walk anyone back safely in thick fog.',
      avatar_color: '#34d399',
      is_roaming: true,
      roaming_note: 'Walking around Student Activity Center after badminton.',
      last_lat: 28.5469,
      last_lng: 77.1944,
      last_location_name: 'Student Activity Center',
    },
    {
      email: 'ananya@winterbuddy.edu',
      name: 'Ananya Sen',
      hostel: 'Frost Valley Hostel',
      department: 'Data Science',
      year: '1st Year',
      bio: 'First winter on campus! Would love buddies for evening library walks.',
      avatar_color: '#f472b6',
      is_roaming: false,
      roaming_note: 'Finishing an assignment in CS Block.',
      last_lat: 28.5445,
      last_lng: 77.1905,
      last_location_name: 'Innovation & CS Block',
    },
    {
      email: 'rohan@winterbuddy.edu',
      name: 'Rohan Kulkarni',
      hostel: 'Maple Residency',
      department: 'Electrical Engineering',
      year: '3rd Year',
      bio: 'Usually carries an extra flashlight & headphones. Brisk walker!',
      avatar_color: '#fbbf24',
      is_roaming: true,
      roaming_note: 'Roaming near Grand Auditorium waiting for someone heading to Maple.',
      last_lat: 28.5451,
      last_lng: 77.1937,
      last_location_name: 'Grand Auditorium',
    },
    {
      email: 'diya@winterbuddy.edu',
      name: 'Diya Patel',
      hostel: 'Pinewood Hostel',
      department: 'Biotechnology',
      year: '2nd Year',
      bio: 'Late lab shifts almost every night. Music + winter mist walks.',
      avatar_color: '#60a5fa',
      is_roaming: false,
      roaming_note: 'Waiting near Main Gate for cab/buddy.',
      last_lat: 28.5476,
      last_lng: 77.1921,
      last_location_name: 'Main Gate (Gate 1)',
    },
  ];

  const byEmail = {};
  for (const u of demoUsers) {
    let existing = await supabaseStore.getUserByEmail(u.email);
    if (!existing) {
      existing = await supabaseStore.createUser({ ...u, password_hash: demoPass });
      console.log('Created user:', u.email);
    }
    byEmail[u.email] = existing;
  }

  const aarav = byEmail['aarav@winterbuddy.edu'];
  const meera = byEmail['meera@winterbuddy.edu'];
  const kabir = byEmail['kabir@winterbuddy.edu'];
  const ananya = byEmail['ananya@winterbuddy.edu'];
  const rohan = byEmail['rohan@winterbuddy.edu'];

  // Seed friendships if empty
  const existingFriends = await supabaseStore.listFriendships();
  if (existingFriends.length === 0) {
    const f1 = await supabaseStore.createFriendship({ requester_id: aarav.id, addressee_id: meera.id });
    await supabaseStore.updateFriendship(f1.id, { status: 'accepted' });
    const f2 = await supabaseStore.createFriendship({ requester_id: aarav.id, addressee_id: kabir.id });
    await supabaseStore.updateFriendship(f2.id, { status: 'accepted' });
    const f3 = await supabaseStore.createFriendship({ requester_id: rohan.id, addressee_id: aarav.id });
    await supabaseStore.updateFriendship(f3.id, { status: 'accepted' });
    await supabaseStore.createFriendship({ requester_id: ananya.id, addressee_id: aarav.id }); // pending
    console.log('Seeded friendships.');
  }

  // Seed active journeys if empty
  const existingJourneys = await supabaseStore.listJourneys();
  if (existingJourneys.length === 0) {
    await supabaseStore.createJourney({
      user_id: meera.id,
      start_name: 'Night Canteen & Cafe',
      start_lat: 28.5463,
      start_lng: 77.1931,
      end_name: 'Pinewood Hostel',
      end_lat: 28.5472,
      end_lng: 77.1879,
      note: 'Leaving right after my cup of masala chai! Taking the well-lit fountain lane.',
      pace: 'relaxed',
      visibility: 'campus',
    });
    const jKabir = await supabaseStore.createJourney({
      user_id: kabir.id,
      start_name: 'Student Activity Center',
      start_lat: 28.5468,
      start_lng: 77.1945,
      end_name: 'Aurora Hostel (North)',
      end_lat: 28.5484,
      end_lng: 77.1961,
      note: 'Heading straight back to Aurora. Have a strong torch for the foggy bend.',
      pace: 'normal',
      visibility: 'campus',
    });
    await supabaseStore.createJourney({
      user_id: ananya.id,
      start_name: 'Innovation & CS Block',
      start_lat: 28.5444,
      start_lng: 77.1904,
      end_name: 'Frost Valley Hostel',
      end_lat: 28.5419,
      end_lng: 77.1895,
      note: 'Fog feels thick tonight — would love a walking partner.',
      pace: 'relaxed',
      visibility: 'campus',
    });
    await supabaseStore.createJourney({
      user_id: rohan.id,
      start_name: 'Grand Auditorium',
      start_lat: 28.5449,
      start_lng: 77.1938,
      end_name: 'Maple Residency',
      end_lat: 28.5426,
      end_lng: 77.1964,
      note: 'Quick walk past Sports Complex. Open to joining anyone halfway.',
      pace: 'brisk',
      visibility: 'campus',
    });
    await supabaseStore.createWalkRequest({
      from_user_id: kabir.id,
      to_user_id: aarav.id,
      journey_id: jKabir.id,
      message: 'Hey Aarav! Also heading to Aurora Hostel — wanna meet at the fountain lane?',
    });
    console.log('Seeded active journeys & walk request.');
  }

  // Seed group meets if empty
  const existingMeets = await supabaseStore.listGroupMeets();
  if (existingMeets.length === 0) {
    const m1 = await supabaseStore.createGroupMeet({
      creator_id: kabir.id,
      title: 'Late Library → Aurora Fog Walk',
      description: 'Nightly buddy walk leaving together from Central Library steps. Flashlights welcome!',
      meet_point: 'Central Library',
      meet_lat: 28.5456,
      meet_lng: 77.1912,
      destination: 'Aurora Hostel (North)',
      dest_lat: 28.5484,
      dest_lng: 77.1961,
      scheduled_for: futureIso(30),
      visibility: 'public',
      max_members: 10,
      tags: ['Library', 'Safety Walk', 'Aurora'],
    });
    await supabaseStore.joinGroupMeet(m1.id, ananya.id);
    await supabaseStore.createMessage({
      room_type: 'meet',
      room_id: m1.id,
      sender_id: kabir.id,
      content: 'Meeting right by the glowing Library portico lights at departure time!',
    });

    await supabaseStore.createGroupMeet({
      creator_id: meera.id,
      title: 'Chai & Walk to Pinewood',
      description: 'Quick hot chai break at Night Canteen followed by a chill stroll past the amphitheatre.',
      meet_point: 'Night Canteen & Cafe',
      meet_lat: 28.5463,
      meet_lng: 77.1931,
      destination: 'Pinewood Hostel',
      dest_lat: 28.5472,
      dest_lng: 77.1879,
      scheduled_for: futureIso(55),
      visibility: 'public',
      max_members: 8,
      tags: ['Chai', 'Relaxed', 'Pinewood'],
    });

    const mPriv = await supabaseStore.createGroupMeet({
      creator_id: aarav.id,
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
      max_members: 6,
      tags: ['Study Group', 'Private', 'Midnight'],
    });
    await supabaseStore.joinGroupMeet(mPriv.id, meera.id);
    console.log('Seeded group meets. Private invite code:', mPriv.invite_code);
  }

  console.log('\n✅ Supabase seed complete!');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});


import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CloudFog,
  Globe,
  Lock,
  MapPin,
  Route,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import WeatherWidget from '../components/WeatherWidget.jsx';
import { api } from '../lib/api.js';
import { formatSchedule } from '../lib/geo.js';
import { useAuth } from '../context/AuthContext.jsx';

const USER_FLOW = [
  {
    step: '01',
    title: 'Upload Start & End Point',
    desc: 'Pick your starting spot and destination hostel using GPS, OpenStreetMap search, or map pin. Choose Public or Private journey + comfort filter.',
    tag: 'Sender',
  },
  {
    step: '02',
    title: 'Nearest People See Request',
    desc: 'Private journeys appear ONLY to your connected Friends. Public journeys appear to Friends AND new people in the Public Area.',
    tag: 'Visibility',
  },
  {
    step: '03',
    title: 'Nearest People Click “Accept”',
    desc: 'Nearby students who want to walk with you tap Accept Request — their offers gather safely under your journey card.',
    tag: 'Respond',
  },
  {
    step: '04',
    title: 'Sender Confirms One Buddy',
    desc: 'You stay in full control: review everyone who accepted and confirm the ONE buddy you want to walk with.',
    tag: 'Match',
  },
  {
    step: '05',
    title: 'Walk & Mark Safe Arrival',
    desc: 'Coordinate via live chat, use Emergency SOS anytime, and tap “Reached Hostel Safely” to notify friends when you arrive.',
    tag: 'Safe Check-in',
  },
];

const USER_ROLES = [
  {
    icon: UserCheck,
    color: '#38bdf8',
    title: 'Connected Friend',
    desc: 'A student who has already accepted your Friend Request (or you accepted theirs). Friends see both your Public & Private journeys and appear in your Dashboard Friends tab.',
  },
  {
    icon: Globe,
    color: '#34d399',
    title: 'New People (Public Area)',
    desc: 'Verified campus students you are not connected with yet. They can only see your Public journeys and can send you a Friend Request or accept a Public walk.',
  },
  {
    icon: Lock,
    color: '#fb7185',
    title: 'Private Journey vs Public Journey',
    desc: 'Private = visible ONLY to connected Friends. Public = visible to Friends + new people in the Public Area. Both support Same-Hostel, Women-Only & pace comfort filters.',
  },
];

const FEATURES = [
  {
    icon: Route,
    label: 'Start → End',
    title: 'Guided Journey Uploads',
    desc: 'Upload start & destination with real OpenStreetMap footpath routes, distance, and walking ETA.',
    color: '#38bdf8',
  },
  {
    icon: CheckCircle2,
    label: 'Safe Matching',
    title: 'Accept → Confirm One Buddy',
    desc: 'Nearest people click Accept; the sender always picks and confirms the final walking partner.',
    color: '#34d399',
  },
  {
    icon: Users,
    label: 'Friend Setup',
    title: 'Complete Friends Dashboard',
    desc: 'Dedicated Friends tab inside your Dashboard: roaming status, incoming/outgoing Friend Requests, invite, chat & unfriend.',
    color: '#a78bfa',
  },
  {
    icon: CalendarClock,
    label: 'Group Meets',
    title: 'Public & Private Group Walks',
    desc: 'Schedule group walks with open campus access or private invite codes plus live group chat.',
    color: '#fbbf24',
  },
  {
    icon: CloudFog,
    label: 'Weather',
    title: 'Live Temp & Fog Ratio',
    desc: 'Real-time OpenWeatherMap temperature, visibility, humidity, and fog ratio with fallback protection.',
    color: '#7dd3fc',
  },
  {
    icon: ShieldAlert,
    label: 'Safety',
    title: 'SOS Alert & Safe Check-In',
    desc: 'One-tap Emergency SOS shares your live GPS link with friends, plus “Reached Hostel Safely” check-ins.',
    color: '#fb7185',
  },
];

export default function HomePage() {
  const { user } = useAuth();
  const [publicMeets, setPublicMeets] = useState([]);

  useEffect(() => {
    api
      .get('/meets?filter=public')
      .then((d) => setPublicMeets((d.meets || []).slice(0, 3)))
      .catch(() => {});
  }, []);

  return (
    <div className="wb-main" style={{ maxWidth: 1180 }}>
      {/* Clean Hero */}
      <section className="hero-grid" style={{ paddingTop: 38, paddingBottom: 42, gap: 38 }}>
        <div>
          <span className="min-eyebrow">Campus Winter Safety Platform</span>

          <h1
            className="hero-title"
            style={{
              fontSize: 'clamp(2.35rem, 4.7vw, 3.7rem)',
              marginTop: 14,
              lineHeight: 1.06,
              letterSpacing: '-0.03em',
            }}
          >
            Walk back to your hostel{' '}
            <span className="gradient-text">without the fog or loneliness.</span>
          </h1>

          <p className="hero-sub" style={{ marginTop: 18, fontSize: '1.03rem', lineHeight: 1.7, maxWidth: 520 }}>
            Upload your Start & End route, let nearest friends or public-area students accept your walk, confirm your preferred buddy, and notify friends the moment you reach your hostel safely.
          </p>

          <div className="hero-ctas" style={{ marginTop: 28 }}>
            <Link to={user ? '/dashboard' : '/login?mode=register'} className="btn btn-primary btn-lg">
              {user ? 'Open Dashboard' : 'Start Your First Walk'}
              <ArrowRight size={17} />
            </Link>
            <a href="#user-flow" className="btn btn-glass btn-lg">
              See User Flow
            </a>
          </div>
        </div>

        <div id="weather">
          <WeatherWidget />
        </div>
      </section>

      <div className="wb-divider" />

      {/* Explicit 5-Step User Flow */}
      <section id="user-flow" className="min-section">
        <div style={{ marginBottom: 28, maxWidth: 640 }}>
          <span className="min-eyebrow">Exact User Flow</span>
          <h2 style={{ fontSize: 'clamp(1.65rem, 3vw, 2.2rem)', marginTop: 8 }}>
            From Start → End to safely inside your hostel.
          </h2>
          <p className="muted mt-2" style={{ fontSize: '0.94rem', lineHeight: 1.65 }}>
            Every journey follows a clear, sender-controlled flow so you always choose who walks beside you.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          {USER_FLOW.map((s) => (
            <div key={s.step} className="min-feature-card" style={{ padding: 22 }}>
              <div className="row-between" style={{ marginBottom: 14 }}>
                <span className="min-step-num" style={{ marginBottom: 0 }}>
                  STEP {s.step}
                </span>
                <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}>
                  {s.tag}
                </span>
              </div>
              <h3 style={{ fontSize: '1.02rem', marginBottom: 8 }}>{s.title}</h3>
              <p className="muted" style={{ fontSize: '0.85rem', lineHeight: 1.58 }}>
                {s.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="wb-divider" />

      {/* Clear Explanation of User Types & Visibility */}
      <section id="users-guide" className="min-section">
        <div style={{ marginBottom: 26, maxWidth: 640 }}>
          <span className="min-eyebrow">Users & Visibility Rules</span>
          <h2 style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.1rem)', marginTop: 8 }}>
            Who is who inside Winter Buddy?
          </h2>
        </div>

        <div className="min-feature-grid">
          {USER_ROLES.map((r) => {
            const Icon = r.icon;
            return (
              <div key={r.title} className="min-feature-card" style={{ padding: 24 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    display: 'grid',
                    placeItems: 'center',
                    marginBottom: 14,
                    background: `${r.color}1c`,
                    border: `1px solid ${r.color}42`,
                  }}
                >
                  <Icon size={20} color={r.color} />
                </div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: 8 }}>{r.title}</h3>
                <p className="muted" style={{ fontSize: '0.88rem', lineHeight: 1.62 }}>
                  {r.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="wb-divider" />

      {/* Features Grid */}
      <section id="features" className="min-section">
        <div style={{ marginBottom: 28, maxWidth: 580 }}>
          <span className="min-eyebrow">All Features</span>
          <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)', marginTop: 8 }}>
            Built for clarity on foggy campus nights.
          </h2>
        </div>

        <div className="min-feature-grid">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="min-feature-card">
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    display: 'grid',
                    placeItems: 'center',
                    marginBottom: 14,
                    background: `${f.color}1c`,
                    border: `1px solid ${f.color}42`,
                  }}
                >
                  <Icon size={19} color={f.color} />
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 5 }}>
                  {f.label}
                </div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: 7 }}>{f.title}</h3>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {publicMeets.length > 0 && (
        <>
          <div className="wb-divider" />
          <section id="meets-preview" className="min-section">
            <div className="row-between" style={{ marginBottom: 24 }}>
              <div>
                <span className="min-eyebrow">Tonight</span>
                <h2 style={{ fontSize: '1.7rem', marginTop: 6 }}>Upcoming Public Group Walks</h2>
              </div>
              <Link to={user ? '/meets' : '/login'} className="btn btn-glass btn-sm">
                View All <ArrowRight size={14} />
              </Link>
            </div>

            <div className="grid-3">
              {publicMeets.map((m) => (
                <div key={m.id} className="min-feature-card" style={{ padding: 22 }}>
                  <div className="row-between" style={{ marginBottom: 12 }}>
                    <span className="badge badge-cyan">
                      <Globe size={11} /> {m.visibility}
                    </span>
                    <span className="subtle">{m.memberCount}/{m.max_members} going</span>
                  </div>
                  <h3 style={{ fontSize: '1.02rem', marginBottom: 6 }}>{m.title}</h3>
                  <p className="muted" style={{ fontSize: '0.85rem', marginBottom: 14 }}>
                    {m.meet_point} → {m.destination}
                  </p>
                  <div className="row-between">
                    <span style={{ fontSize: '0.78rem', color: '#fde68a' }}>
                      {formatSchedule(m.scheduled_for)}
                    </span>
                    <Link to={user ? '/meets' : '/login'} className="btn btn-primary btn-sm">
                      Join
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <div className="wb-divider" />

      <section className="min-section" style={{ textAlign: 'center' }}>
        <ShieldCheck size={28} color="#34d399" />
        <h2 style={{ fontSize: '1.65rem', marginTop: 12 }}>Ready for your walk back?</h2>
        <p className="muted mt-2" style={{ maxWidth: 460, margin: '8px auto 22px', fontSize: '0.94rem' }}>
          Create your student account, upload your Start & End route, and walk home with company tonight.
        </p>
        <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to={user ? '/dashboard' : '/login?mode=register'} className="btn btn-primary btn-lg">
            {user ? 'Go to Dashboard' : 'Create Student Account'} <ArrowRight size={17} />
          </Link>
          <Link to="/login" className="btn btn-glass btn-lg">
            Try Demo Login
          </Link>
        </div>
      </section>
    </div>
  );
}

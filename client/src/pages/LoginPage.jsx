import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Snowflake, LogIn, UserPlus, ShieldCheck, CloudFog, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocationCtx } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { getInitials } from '../lib/geo.js';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [hostel, setHostel] = useState('Aurora Hostel (North)');
  const [department, setDepartment] = useState('Computer Science');
  const [year, setYear] = useState('2nd Year');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [demos, setDemos] = useState([]);
  const [hintPassword, setHintPassword] = useState('winter123');

  const { login, register } = useAuth();
  const { hostels } = useLocationCtx();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  useEffect(() => {
    setMode(searchParams.get('mode') === 'register' ? 'register' : 'login');
  }, [searchParams]);

  useEffect(() => {
    api
      .get('/auth/demo-accounts')
      .then((d) => {
        setDemos(d.demos || []);
        if (d.hintPassword) setHintPassword(d.hintPassword);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        showToast('Welcome back to Winter Buddy!', 'success');
      } else {
        await register({ email, password, name, hostel, department, year });
        showToast('Account created! Ready to find a walking buddy.', 'success');
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword(hintPassword);
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, hintPassword);
      showToast(`Signed in as demo student (${demoEmail})`, 'success');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="auth-grid">
        {/* Left Atmospheric Info Panel */}
        <div className="glass-panel stack-md" style={{ padding: 32, justifyContent: 'space-between' }}>
          <div className="stack-md">
            <span className="glass-pill pill-ice" style={{ width: 'fit-content' }}>
              <Snowflake size={14} /> Student Campus Portal
            </span>
            <h1 style={{ fontSize: '2rem', lineHeight: 1.15 }}>
              Walk back <span className="text-gradient">warmer & safer</span> tonight.
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Sign in with your personal student account to start journeys, enable GPS discovery, see which friends are roaming alone, and join public or private group walks.
            </p>

            <div className="stack-sm" style={{ marginTop: 8 }}>
              <div className="glass-subcard row" style={{ padding: 12, gap: 12 }}>
                <CloudFog size={19} color="#7dd3fc" />
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Live Fog Ratio Alerts</strong>
                  <div style={{ color: 'var(--text-muted)' }}>Know visibility before stepping out</div>
                </div>
              </div>
              <div className="glass-subcard row" style={{ padding: 12, gap: 12 }}>
                <Users size={19} color="#a78bfa" />
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Private & Public Meets</strong>
                  <div style={{ color: 'var(--text-muted)' }}>Test private join using code <code style={{ color: '#fde68a' }}>WB-SNOW24</code></div>
                </div>
              </div>
              <div className="glass-subcard row" style={{ padding: 12, gap: 12 }}>
                <ShieldCheck size={19} color="#34d399" />
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Privacy-First Location</strong>
                  <div style={{ color: 'var(--text-muted)' }}>Share GPS only when you want — or use a campus pin</div>
                </div>
              </div>
            </div>
          </div>

          {demos.length > 0 && (
            <div className="stack-sm" style={{ marginTop: 22 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                One-Click Demo Student Accounts (password: {hintPassword})
              </div>
              <div className="stack-sm">
                {demos.map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    className="glass-subcard row-between"
                    style={{
                      padding: '9px 12px',
                      cursor: 'pointer',
                      border: '1px solid rgba(186,230,253,0.2)',
                      background: 'rgba(255,255,255,0.06)',
                      textAlign: 'left',
                    }}
                    onClick={() => quickDemoLogin(d.email)}
                    disabled={submitting}
                  >
                    <div className="row" style={{ gap: 10 }}>
                      <span
                        className="avatar"
                        style={{ width: 32, height: 32, fontSize: '0.74rem', background: d.avatar_color }}
                      >
                        {getInitials(d.name)}
                      </span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{d.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {d.hostel} · {d.email}
                        </div>
                      </div>
                    </div>
                    <span className="glass-pill pill-ice">Enter</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Auth Form */}
        <div className="glass-panel" style={{ padding: 32 }}>
          <div className="tab-bar" style={{ marginBottom: 22 }}>
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              <LogIn size={15} /> Log In
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              <UserPlus size={15} /> Create Account
            </button>
          </div>

          <h2 style={{ fontSize: '1.5rem', marginBottom: 6 }}>
            {mode === 'login' ? 'Welcome back!' : 'Join Winter Buddy'}
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 20 }}>
            {mode === 'login'
              ? 'Log in to find buddies near you and manage your walks.'
              : 'Create your separate student account in under a minute.'}
          </p>

          {error && (
            <div
              className="glass-subcard"
              style={{
                padding: '10px 14px',
                marginBottom: 16,
                borderColor: 'rgba(251,113,133,0.45)',
                background: 'rgba(251,113,133,0.12)',
                color: '#fecdd3',
                fontSize: '0.86rem',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="stack-md">
            {mode === 'register' && (
              <div>
                <label className="field-label">Full Name</label>
                <input
                  className="glass-input"
                  placeholder="e.g., Priya Nair"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label className="field-label">Student Email</label>
              <input
                type="email"
                className="glass-input"
                placeholder="you@winterbuddy.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="field-label">Password</label>
              <input
                type="password"
                className="glass-input"
                placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {mode === 'register' && (
              <>
                <div className="form-grid-2">
                  <div>
                    <label className="field-label">Your Hostel</label>
                    <select className="glass-select" value={hostel} onChange={(e) => setHostel(e.target.value)}>
                      {(hostels.length ? hostels : ['Aurora Hostel (North)', 'Pinewood Hostel', 'Frost Valley Hostel', 'Maple Residency']).map(
                        (h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Year</label>
                    <select className="glass-select" value={year} onChange={(e) => setYear(e.target.value)}>
                      <option>1st Year</option>
                      <option>2nd Year</option>
                      <option>3rd Year</option>
                      <option>4th Year</option>
                      <option>Postgrad</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="field-label">Department</label>
                  <input
                    className="glass-input"
                    placeholder="e.g., Computer Science"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: 6 }} disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In to Winter Buddy'
                : 'Create Student Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

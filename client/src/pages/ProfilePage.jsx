import { useEffect, useState } from 'react';
import { Crosshair, History, Radio, Save, ShieldCheck, UserCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocationCtx } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { getInitials, timeAgo } from '../lib/geo.js';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { coords, hostels, permission, locating, requestLocationPermission } = useLocationCtx();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [hostel, setHostel] = useState(user?.hostel || 'Aurora Hostel (North)');
  const [department, setDepartment] = useState(user?.department || '');
  const [year, setYear] = useState(user?.year || '2nd Year');
  const [bio, setBio] = useState(user?.bio || '');
  const [isRoaming, setIsRoaming] = useState(Boolean(user?.is_roaming));
  const [roamingNote, setRoamingNote] = useState(user?.roaming_note || '');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    api
      .get('/journeys/me')
      .then((d) => setHistory(d.history || []))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name,
        hostel,
        department,
        year,
        bio,
        is_roaming: isRoaming,
        roaming_note: roamingNote,
      });
      showToast('Profile saved successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGPS = async () => {
    const res = await requestLocationPermission();
    if (res.ok) showToast('Live GPS position synced to your account!', 'success');
    else showToast(res.reason || 'Location permission denied.', 'error');
  };

  return (
    <div className="page-container stack-lg">
      <div className="row-between">
        <div className="row" style={{ gap: 14 }}>
          <span
            className="avatar"
            style={{ width: 62, height: 62, fontSize: '1.35rem', background: user?.avatar_color || '#38bdf8' }}
          >
            {getInitials(user?.name)}
          </span>
          <div>
            <span className="glass-pill pill-ice" style={{ marginBottom: 6 }}>
              <UserCircle size={13} /> Student Account
            </span>
            <h1 style={{ fontSize: '1.8rem' }}>{user?.name}</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              {user?.email} · {user?.hostel}
            </p>
          </div>
        </div>

        <button className="btn btn-primary btn-sm" onClick={handleGPS} disabled={locating}>
          <Crosshair size={15} />
          {locating ? 'Locating...' : permission === 'granted' ? 'Refresh GPS Pin' : 'Allow Location'}
        </button>
      </div>

      <div className="two-col-grid">
        <div className="glass-panel" style={{ padding: 24 }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: 16 }}>Edit Profile & Roaming Status</h2>
          <form onSubmit={handleSave} className="stack-sm">
            <div>
              <label className="field-label">Full Name</label>
              <input className="glass-input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div className="form-grid-2">
              <div>
                <label className="field-label">Hostel</label>
                <select className="glass-select" value={hostel} onChange={(e) => setHostel(e.target.value)}>
                  {(hostels.length ? hostels : [hostel]).map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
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
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., Computer Science"
              />
            </div>

            <div>
              <label className="field-label">Short Bio</label>
              <textarea
                className="glass-textarea"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell classmates about your usual night walk routes..."
              />
            </div>

            <div
              className="glass-subcard row-between"
              style={{ padding: '12px 14px', borderColor: isRoaming ? 'rgba(52,211,153,0.4)' : undefined }}
            >
              <div className="row" style={{ gap: 10 }}>
                <Radio size={18} color={isRoaming ? '#34d399' : '#7ea0c2'} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Visible as Roaming Alone</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Lets friends know you are outside and happy to walk together
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isRoaming}
                onChange={(e) => setIsRoaming(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#34d399', cursor: 'pointer' }}
              />
            </div>

            <div>
              <label className="field-label">Roaming Note</label>
              <input
                className="glass-input"
                value={roamingNote}
                onChange={(e) => setRoamingNote(e.target.value)}
                placeholder="e.g., Grabbing chai at Night Canteen before heading back"
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: 8 }} disabled={saving}>
              <Save size={15} />
              {saving ? 'Saving...' : 'Save Account Settings'}
            </button>
          </form>
        </div>

        <div className="stack-md">
          <div className="glass-panel stack-sm" style={{ padding: 22 }}>
            <div className="row" style={{ gap: 8 }}>
              <ShieldCheck size={19} color="#34d399" />
              <h2 style={{ fontSize: '1.12rem' }}>Location & Privacy</h2>
            </div>
            <div className="glass-subcard stack-sm" style={{ padding: 14, fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Permission:</span>{' '}
                <strong style={{ color: permission === 'granted' ? '#6ee7b7' : '#fde68a' }}>
                  {permission.toUpperCase()}
                </strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Active Pin:</span> {coords.label}
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Coordinates:</span> {coords.lat}, {coords.lng}
              </div>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Your coordinates are only used to calculate Haversine distance to nearby campus walkers and group meets. You can switch to a manual campus pin at any time.
            </p>
          </div>

          <div className="glass-panel stack-sm" style={{ padding: 22 }}>
            <div className="row" style={{ gap: 8 }}>
              <History size={19} color="#7dd3fc" />
              <h2 style={{ fontSize: '1.12rem' }}>Recent Journey History</h2>
            </div>
            {history.length === 0 ? (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                No completed journeys yet. Start your first walk from the Dashboard!
              </p>
            ) : (
              history.map((j) => (
                <div key={j.id} className="glass-subcard row-between" style={{ padding: '10px 12px' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                      {j.start_name} → {j.end_name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {timeAgo(j.started_at)} · {j.pace} pace
                    </div>
                  </div>
                  <span className={`glass-pill ${j.status === 'completed' ? 'pill-mint' : 'pill-rose'}`}>
                    {j.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

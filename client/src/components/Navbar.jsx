import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Snowflake,
  UserCircle2,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getInitials } from '../lib/geo.js';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate('/');
  };

  const links = user
    ? [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/discover', label: 'Nearest', icon: Compass },
        { to: '/friends', label: 'Friends', icon: Users },
        { to: '/meets', label: 'Group Meets', icon: UsersRound },
        { to: '/profile', label: 'Profile', icon: UserCircle2 },
      ]
    : [];

  return (
    <header className="wb-nav-wrap">
      <nav className="wb-nav">
        <Link to={user ? '/dashboard' : '/'} className="wb-brand" onClick={() => setOpen(false)}>
          <span className="wb-brand-icon">
            <Snowflake size={18} />
          </span>
          <span>Winter Buddy</span>
        </Link>

        {user ? (
          <div className="wb-nav-links">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `wb-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </div>
        ) : (
          <div className="wb-nav-links">
            <a href="/#features" className="wb-nav-link">Features</a>
            <a href="/#weather" className="wb-nav-link">Live Fog</a>
            <a href="/#meets-preview" className="wb-nav-link">Group Meets</a>
          </div>
        )}

        <div className="wb-nav-actions wb-nav-actions-desktop">
          {user ? (
            <>
              <Link to="/profile" className="row" style={{ gap: 8 }}>
                <span
                  className="wb-avatar wb-avatar-sm"
                  style={{ background: user.avatar_color || '#38bdf8' }}
                >
                  {getInitials(user.name)}
                </span>
                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  {user.name.split(' ')[0]}
                </span>
              </Link>
              <button type="button" className="btn btn-glass btn-sm" onClick={handleLogout}>
                <LogOut size={14} /> Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-glass btn-sm">Login</Link>
              <Link to="/login?mode=register" className="btn btn-primary btn-sm">Join Campus</Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="wb-mobile-toggle"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation menu"
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>

        {open && (
          <div className="wb-mobile-menu">
            {user ? (
              <>
                {links.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) => `wb-nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={16} />
                    {label}
                  </NavLink>
                ))}
                <button type="button" className="btn btn-danger btn-sm mt-1" onClick={handleLogout}>
                  <LogOut size={14} /> Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-glass btn-sm" onClick={() => setOpen(false)}>
                  Login
                </Link>
                <Link
                  to="/login?mode=register"
                  className="btn btn-primary btn-sm"
                  onClick={() => setOpen(false)}
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}

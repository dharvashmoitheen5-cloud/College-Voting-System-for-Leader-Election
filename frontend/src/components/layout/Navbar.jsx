import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Info,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import collegeLogo from '../../assets/logo/college-logo.png';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('cvs-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [pillStyle, setPillStyle] = useState({ width: 0, x: 0, visible: false, smooth: false });

  const navRef = useRef(null);
  const glareRef = useRef(null);
  const itemsRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cvs-theme', theme);
  }, [theme]);

  const updateActivePill = useCallback((smooth = true) => {
    const container = itemsRef.current;
    if (!container) return;
    const activeEl = container.querySelector('.liquid-nav-btn.active');
    if (!activeEl) {
      setPillStyle((prev) => ({ ...prev, visible: false }));
      return;
    }
    setPillStyle({
      width: activeEl.offsetWidth,
      x: activeEl.offsetLeft,
      visible: true,
      smooth,
    });
  }, []);

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => updateActivePill(true));
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, user, theme, mobileOpen, updateActivePill]);

  useEffect(() => {
    const handleResize = () => updateActivePill(false);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [updateActivePill]);

  const handleMouseMove = (e) => {
    if (!navRef.current || !glareRef.current) return;
    const rect = navRef.current.getBoundingClientRect();
    glareRef.current.style.setProperty('--x', `${e.clientX - rect.left}px`);
    glareRef.current.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    toast.info('You have been logged out.');
    navigate('/');
  };

  const closeMenu = () => setMobileOpen(false);

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/about', label: 'About', icon: Info },
  ];

  if (user) {
    if (user.role === 'admin') {
      navItems.push({ to: '/admin', label: 'Admin', icon: ShieldCheck });
    } else {
      navItems.push({ to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard });
      navItems.push({ to: '/student/profile', label: 'Profile', icon: User });
    }
    navItems.push({ to: '/change-password', label: 'Password', icon: KeyRound });
  } else {
    navItems.push({ to: '/login', label: 'Login', icon: LogIn });
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand" onClick={closeMenu}>
          <img src={collegeLogo} alt="The New College Crest" className="brand-logo" />
          <span>
            <span className="brand-title">
              The New College <small>(Autonomous)</small>
            </span>
            <span className="brand-sub">College Voting System for Leader Election</span>
          </span>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className={`nav-links ${mobileOpen ? 'open' : ''}`}>
          <nav
            ref={navRef}
            className="liquid-nav"
            aria-label="Main Navigation"
            onMouseMove={handleMouseMove}
          >
            <div className="liquid-glare-container" aria-hidden="true">
              <div className="liquid-glare" ref={glareRef} />
            </div>

            <div className="liquid-nav-items" ref={itemsRef}>
              <div
                className="liquid-active-pill"
                aria-hidden="true"
                style={{
                  width: `${pillStyle.width}px`,
                  transform: `translateX(${pillStyle.x}px)`,
                  opacity: pillStyle.visible ? 1 : 0,
                  transition: pillStyle.smooth
                    ? 'transform 0.5s cubic-bezier(0.34, 1.2, 0.64, 1), width 0.5s cubic-bezier(0.34, 1.2, 0.64, 1), opacity 0.25s ease, background 0.5s ease, box-shadow 0.5s ease'
                    : 'none',
                }}
              />

              {navItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={closeMenu}
                  className={({ isActive }) => `liquid-nav-btn ${isActive ? 'active' : ''}`}
                >
                  <span className="liquid-btn-content">
                    <Icon size={17} strokeWidth={2.1} />
                    <span>{label}</span>
                  </span>
                </NavLink>
              ))}
            </div>

            <div className="liquid-divider" aria-hidden="true" />

            <button
              type="button"
              className="liquid-theme-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <span className="theme-icon-wrapper">
                <Sun className="sun" size={18} strokeWidth={2.2} />
                <Moon className="moon" size={18} strokeWidth={2.2} />
              </span>
            </button>
          </nav>

          {user && (
            <div className="flex-row">
              <span className="nav-user-pill">
                <span>{user.roll_no}</span>
                <span className="badge badge-shift">
                  {user.role === 'admin' ? 'Admin' : `Shift ${user.shift}`}
                </span>
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  LogOut,
  PanelLeftOpen,
} from 'lucide-react';
import collegeLogo from '../../assets/logo/college-logo.png';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getInitials } from '../../utils/formatters';

export default function GlassySidebar({
  title = 'Portal Menu',
  subtitle = 'The New College',
  items = [],
}) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast.info('You have been logged out.');
    navigate('/');
  };

  return (
    <aside
      className={`glassy-sidebar ${collapsed ? 'is-rail' : 'is-panel'}`}
      aria-label={`${title} Navigation`}
    >
      <div className="glassy-header">
        <div className="glassy-brand">
          <div className="glassy-brand-mark">
            <img src={collegeLogo} alt="College Crest" />
          </div>
          {!collapsed && (
            <div className="glassy-brand-text">
              <div className="glassy-brand-name">{title}</div>
              <div className="glassy-brand-sub">{subtitle}</div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="glassy-collapse-btn"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <ChevronLeft size={17} />}
        </button>
      </div>

      <hr className="glassy-hr" />

      {!collapsed && <div className="glassy-menu-label">MENU</div>}

      <nav className="glassy-menu-nav">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={collapsed ? label : undefined}
            className={({ isActive }) => `glassy-menu-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={19} strokeWidth={1.9} className="glassy-item-icon" />
            {!collapsed && (
              <>
                <span className="glassy-item-label">{label}</span>
                <ChevronRight size={15} className="glassy-item-chev" />
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="glassy-spacer" />

      {!collapsed && (
        <div className="glassy-security-pill">
          <Lock size={15} />
          <span>Secret Ballot Protected</span>
        </div>
      )}

      {user && (
        <div className="glassy-user-row">
          <div className="glassy-avatar" title={user.name}>
            {getInitials(user.name)}
          </div>
          {!collapsed && (
            <div className="glassy-user-who">
              <div className="glassy-user-name">{user.name}</div>
              <div className="glassy-user-sub">
                {user.roll_no} &bull; {user.role === 'admin' ? 'Admin' : `Shift ${user.shift}`}
              </div>
            </div>
          )}
          <button
            type="button"
            className="glassy-logout-btn"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
          >
            <LogOut size={16} />
          </button>
        </div>
      )}
    </aside>
  );
}

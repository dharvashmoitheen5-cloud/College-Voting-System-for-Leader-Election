import React from 'react';

export default function StatCard({ icon: Icon, label, value, sub, accent = 'royal' }) {
  return (
    <div className={`card stat-card accent-${accent}`}>
      <div className="stat-icon" aria-hidden="true">
        {Icon && <Icon size={22} />}
      </div>
      <div>
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {sub && <span className="stat-sub">{sub}</span>}
      </div>
    </div>
  );
}

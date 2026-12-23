import React from 'react';

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card text-center" style={{ padding: '2.5rem 1.5rem' }}>
      {Icon && (
        <div style={{ display: 'inline-flex', padding: '0.85rem', borderRadius: '14px', background: '#eff6ff', color: '#2563eb', marginBottom: '0.75rem' }}>
          <Icon size={28} />
        </div>
      )}
      <h3>{title}</h3>
      {description && <p className="muted" style={{ maxWidth: '46ch', margin: '0.25rem auto 1rem' }}>{description}</p>}
      {action}
    </div>
  );
}

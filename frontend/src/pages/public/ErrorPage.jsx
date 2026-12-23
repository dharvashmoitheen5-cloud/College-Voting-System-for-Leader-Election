import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ShieldAlert } from 'lucide-react';

export default function ErrorPage({ code = 404 }) {
  const configs = {
    403: {
      title: '403 – Access Denied',
      message: 'You do not have permission to view this page or perform this action.',
      icon: ShieldAlert,
    },
    404: {
      title: '404 – Page Not Found',
      message: 'The page or election record you requested could not be found.',
      icon: AlertTriangle,
    },
    500: {
      title: '500 – Server Error',
      message: 'An unexpected error occurred on the server. Please try again shortly.',
      icon: AlertTriangle,
    },
  };

  const { title, message, icon: Icon } = configs[code] || configs[404];

  return (
    <section className="auth-wrapper">
      <div className="card auth-card text-center">
        <div
          style={{
            display: 'inline-flex',
            padding: '0.9rem',
            borderRadius: '16px',
            background: code === 403 ? '#fee2e2' : '#eff6ff',
            color: code === 403 ? '#dc2626' : '#2563eb',
            marginBottom: '0.85rem',
          }}
        >
          <Icon size={32} />
        </div>
        <h1>{title}</h1>
        <p className="muted mb-2">{message}</p>
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={16} />
          <span>Return Home</span>
        </Link>
      </div>
    </section>
  );
}

import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, LayoutDashboard, Lock } from 'lucide-react';

export default function VoteSuccessPage() {
  const location = useLocation();
  const { electionTitle, postTitle } = location.state || {};

  return (
    <section className="auth-wrapper">
      <div className="card auth-card text-center">
        <div
          style={{
            display: 'inline-flex',
            padding: '1rem',
            borderRadius: '20px',
            background: '#d1fae5',
            color: '#059669',
            marginBottom: '0.9rem',
          }}
        >
          <CheckCircle2 size={42} />
        </div>
        <span className="badge badge-voted mb-1">Ballot Recorded</span>
        <h1>Your vote has been recorded.</h1>
        {electionTitle && (
          <p style={{ fontWeight: 600, color: 'var(--navy)' }}>
            {electionTitle} {postTitle ? `• ${postTitle}` : ''}
          </p>
        )}
        <p className="muted">
          Your selection has been stored anonymously in the ballot box without any link to your
          student identity.
        </p>

        <div className="alert alert-info mt-2 mb-2" style={{ textAlign: 'left', fontSize: '0.84rem' }}>
          <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Official results will become visible on your dashboard once the Election Officer closes
            voting and publishes the certified tally.
          </span>
        </div>

        <Link to="/student/dashboard" className="btn btn-primary">
          <LayoutDashboard size={16} />
          <span>Return to Dashboard</span>
        </Link>
      </div>
    </section>
  );
}

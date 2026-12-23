import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Lock, ShieldCheck, Vote } from 'lucide-react';
import collegeBuilding from '../../assets/illustrations/college-building.jpg';
import votingBox from '../../assets/illustrations/voting-box.png';
import electionIcon from '../../assets/icons/election.svg';
import resultsIcon from '../../assets/icons/results.svg';
import studentsIcon from '../../assets/icons/students.svg';
import votesIcon from '../../assets/icons/votes.svg';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { formatIST } from '../../utils/formatters';

export default function HomePage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState({ active_elections: [], published_elections: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authService
      .getPublicOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const dashboardPath = user?.role === 'admin' ? '/admin' : '/student/dashboard';

  return (
    <div>
      <section className="card hero-card">
        <img src={collegeBuilding} alt="" className="hero-bg-photo" aria-hidden="true" />
        <div className="hero-split">
          <div>
            <span className="hero-kicker">
              <ShieldCheck size={14} />
              Official Student Council Election Portal
            </span>
            <h1>College Voting System for Leader Election</h1>
            <p className="hero-lead">
              Welcome to the official digital election portal for{' '}
              <strong>The New College (Autonomous), Chennai – 600 014</strong>. Cast your
              secret-ballot vote securely across Shift 1 and Shift 2 with transparent, real-time
              verification.
            </p>
            <div className="hero-actions">
              {user ? (
                <Link to={dashboardPath} className="btn btn-white">
                  <span>Go to {user.role === 'admin' ? 'Admin' : 'Student'} Dashboard</span>
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <Link to="/login" className="btn btn-white">
                  <span>Student / Admin Login</span>
                  <ArrowRight size={16} />
                </Link>
              )}
              <Link to="/about" className="btn btn-glass">
                About Project
              </Link>
            </div>
          </div>

          <div className="hero-visual">
            <img
              src={votingBox}
              alt="Secure Digital Ballot Box"
              className="hero-voting-box"
            />
          </div>
        </div>
      </section>

      <section className="stats-grid">
        <div className="card stat-card">
          <img src={votesIcon} alt="" width={38} height={38} />
          <div>
            <span className="stat-label">Ballot Privacy</span>
            <strong style={{ color: 'var(--navy)' }}>Secret Ballot</strong>
            <span className="stat-sub">Unlinked voter &amp; vote records</span>
          </div>
        </div>
        <div className="card stat-card accent-emerald">
          <img src={studentsIcon} alt="" width={38} height={38} />
          <div>
            <span className="stat-label">Eligibility</span>
            <strong style={{ color: 'var(--navy)' }}>Shift 1 &amp; Shift 2</strong>
            <span className="stat-sub">One vote per student per election</span>
          </div>
        </div>
        <div className="card stat-card accent-purple">
          <img src={electionIcon} alt="" width={38} height={38} />
          <div>
            <span className="stat-label">Positions</span>
            <strong style={{ color: 'var(--navy)' }}>8+ Leader Posts</strong>
            <span className="stat-sub">Dynamic shift-aware positions</span>
          </div>
        </div>
        <div className="card stat-card accent-amber">
          <img src={resultsIcon} alt="" width={38} height={38} />
          <div>
            <span className="stat-label">Transparency</span>
            <strong style={{ color: 'var(--navy)' }}>Verified Results</strong>
            <span className="stat-sub">Charts, CSV &amp; PDF reports</span>
          </div>
        </div>
      </section>

      {loading ? (
        <LoadingSpinner label="Loading election notices..." />
      ) : (
        <section className="grid-2">
          <div className="card card-interactive">
            <div className="card-top">
              <div>
                <h2>Active Elections</h2>
                <p className="small-meta">Elections currently open for student voting (IST)</p>
              </div>
              <Vote size={22} color="#2563eb" />
            </div>

            {overview.active_elections.length > 0 ? (
              <div className="form-stack">
                {overview.active_elections.map((election) => (
                  <div
                    key={election.id}
                    style={{
                      padding: '0.95rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-muted)',
                    }}
                  >
                    <div className="flex-row justify-between">
                      <strong>{election.title}</strong>
                      <div className="badge-group">
                        <StatusBadge status="open" label="Open" />
                        <span className="badge badge-shift">Shift {election.shift}</span>
                      </div>
                    </div>
                    {election.description && (
                      <p className="small-meta mt-1">{election.description}</p>
                    )}
                    <div className="small-meta mt-1">
                      Closes: {formatIST(election.end_time)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No elections are currently open for voting.</p>
            )}
          </div>

          <div className="card card-interactive">
            <div className="card-top">
              <div>
                <h2>Published Results</h2>
                <p className="small-meta">Official certified results published by the Election Officer</p>
              </div>
              <BarChart3 size={22} color="#059669" />
            </div>

            {overview.published_elections.length > 0 ? (
              <div className="form-stack">
                {overview.published_elections.map((election) => (
                  <div
                    key={election.id}
                    style={{
                      padding: '0.95rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <strong>{election.title}</strong>
                      <div className="badge-group mt-1">
                        <StatusBadge status="published" />
                        <span className="badge badge-shift">Shift {election.shift}</span>
                      </div>
                    </div>

                    {user?.role === 'student' && (
                      <Link to={`/student/results/${election.id}`} className="btn btn-sm btn-primary">
                        View Results
                      </Link>
                    )}
                    {user?.role === 'admin' && (
                      <Link to={`/admin/results/${election.id}`} className="btn btn-sm btn-primary">
                        View Results
                      </Link>
                    )}
                    {!user && (
                      <Link to="/login" className="btn btn-sm btn-secondary">
                        <Lock size={14} />
                        Login to View
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No election results have been published yet.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

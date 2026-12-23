import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  ShieldCheck,
  User,
  Vote,
} from 'lucide-react';
import { studentService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { formatIST } from '../../utils/formatters';
import { useCountdown } from '../../hooks/useCountdown';
import StatusBadge from '../../components/common/StatusBadge';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';

function ElectionCard({ election }) {
  const countdown = useCountdown(election.is_open_now ? election.end_time : null);

  return (
    <article className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div>
        <div className="card-top">
          <div>
            <h2>{election.title}</h2>
            <p className="small-meta">{election.description || 'Student Council Leader Election'}</p>
          </div>
          <div className="badge-group">
            <span className="badge badge-shift">Shift {election.shift}</span>
            <StatusBadge status={election.status} />
            {election.has_voted && (
              <span className="badge badge-voted">
                <CheckCircle2 size={13} />
                Voted
              </span>
            )}
          </div>
        </div>

        <div className="flex-row justify-between mb-1" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          <span className="flex-row">
            <Calendar size={14} />
            <span>
              {formatIST(election.start_time)} &ndash; {formatIST(election.end_time)} (IST)
            </span>
          </span>
          {election.is_open_now && !election.has_voted && countdown.label && (
            <span className="countdown-pill">
              <Clock size={13} />
              <span>{countdown.label}</span>
            </span>
          )}
        </div>

        <div style={{ marginTop: '0.85rem' }}>
          <div className="small-meta" style={{ fontWeight: 700, color: 'var(--navy)' }}>
            Eligible Voting Positions ({election.posts.length})
          </div>
          {election.posts.length > 0 ? (
            <div className="post-status-list">
              {election.posts.map((post) => (
                <span
                  key={post.id}
                  className={`post-pill ${post.voted ? 'post-pill-voted' : ''}`}
                >
                  <span>{post.title}</span>
                  {post.voted && <CheckCircle2 size={13} />}
                </span>
              ))}
            </div>
          ) : (
            <p className="small-meta mt-1">No positions assigned to your shift in this election.</p>
          )}
        </div>
      </div>

      <div className="mt-2" style={{ paddingTop: '0.85rem', borderTop: '1px solid var(--border)' }}>
        {election.status === 'published' ? (
          <Link to={`/student/results/${election.id}`} className="btn btn-primary">
            <BarChart3 size={16} />
            <span>View Published Results</span>
          </Link>
        ) : election.has_voted ? (
          <div className="alert alert-success" style={{ padding: '0.6rem 0.85rem' }}>
            <CheckCircle2 size={16} />
            <span>Your vote has been recorded. Official results will appear here once published.</span>
          </div>
        ) : election.is_open_now && election.posts.length > 0 ? (
          <Link to={`/student/vote/${election.id}`} className="btn btn-primary">
            <Vote size={16} />
            <span>Open Ballot &amp; Cast Vote</span>
          </Link>
        ) : (
          <span className="small-meta">
            {election.status === 'open'
              ? 'Voting window is not currently active or no eligible positions are open.'
              : 'Voting is closed. Results are pending official publication.'}
          </span>
        )}
      </div>
    </article>
  );
}

export default function StudentDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    studentService
      .getDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load student dashboard.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner fullPage label="Loading your student dashboard..." />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const student = data?.student || {};
  const elections = data?.elections || [];
  const openCount = elections.filter((e) => e.is_open_now).length;
  const votedCount = elections.filter((e) => e.has_voted).length;
  const publishedCount = elections.filter((e) => e.status === 'published').length;

  return (
    <div>
      <section className="card admin-hero mb-2">
        <div className="flex-row justify-between">
          <div>
            <span className="hero-kicker">
              <GraduationCap size={14} />
              Shift {student.shift} Voter Portal
            </span>
            <h1>Welcome, {student.name}</h1>
            <p style={{ marginBottom: 0 }}>
              Roll No: <strong>{student.roll_no}</strong> &bull; {student.department} (
              {student.year})
            </p>
          </div>
          <div className="hero-actions">
            <Link to="/student/profile" className="btn btn-glass">
              <User size={16} />
              <span>My Profile</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="stats-grid">
        <StatCard
          icon={Vote}
          label="Open Elections"
          value={openCount}
          sub="Available for voting now"
          accent="emerald"
        />
        <StatCard
          icon={CheckCircle2}
          label="Elections Voted"
          value={votedCount}
          sub="Secret ballot recorded"
          accent="purple"
        />
        <StatCard
          icon={BarChart3}
          label="Published Results"
          value={publishedCount}
          sub="Certified official tallies"
          accent="royal"
        />
        <StatCard
          icon={ShieldCheck}
          label="Registered Shift"
          value={`Shift ${student.shift}`}
          sub="Verified voter eligibility"
          accent="amber"
        />
      </section>

      <div className="page-header">
        <div>
          <h2>Available Elections &amp; Results</h2>
          <p className="small-meta">
            You may cast one secret-ballot vote per election for a position eligible in your shift.
          </p>
        </div>
      </div>

      {elections.length > 0 ? (
        <div className="grid-2">
          {elections.map((election) => (
            <ElectionCard key={election.id} election={election} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Vote}
          title="No Elections Available"
          description="There are no open or published elections at the moment. Please check back when the Election Officer opens voting."
        />
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck2,
  ClipboardList,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  Shield,
  UserCheck,
  Users,
  Vote,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminService } from '../../services/adminService';
import { electionService } from '../../services/electionService';
import { getErrorMessage } from '../../services/api';
import { formatIST } from '../../utils/formatters';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  ShiftComparisonChart,
  TurnoutDoughnutChart,
} from '../../components/results/ResultsCharts';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);
  const [busy, setBusy] = useState(false);

  // Quick position form
  const [posElectionId, setPosElectionId] = useState('');
  const [posTitle, setPosTitle] = useState('');
  const [posShift, setPosShift] = useState('both');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await adminService.getDashboard();
      setData(res);
      if (!posElectionId && res.elections?.length > 0) {
        setPosElectionId(res.elections[0].id);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [posElectionId, toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filteredElections = useMemo(() => {
    if (!data?.elections) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.elections;
    return data.elections.filter((e) =>
      `${e.title} shift ${e.shift} ${e.status}`.toLowerCase().includes(q)
    );
  }, [data, search]);

  const executeConfirmedAction = async () => {
    if (!confirmModal) return;
    setBusy(true);
    try {
      const res = await confirmModal.action();
      toast.success(res.message || 'Action completed.');
      setConfirmModal(null);
      await loadDashboard();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Action failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddPosition = async (e) => {
    e.preventDefault();
    if (!posElectionId || !posTitle.trim()) return;
    try {
      const res = await electionService.createPost({
        election_id: posElectionId,
        title: posTitle.trim(),
        shift_assignment: posShift,
      });
      toast.success(res.message || 'Position added.');
      setPosTitle('');
      await loadDashboard();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add position.'));
    }
  };

  const handleTogglePost = async (postId) => {
    try {
      const res = await electionService.togglePost(postId);
      toast.success(res.message);
      await loadDashboard();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update position.'));
    }
  };

  if (loading || !data) {
    return <LoadingSpinner fullPage label="Loading Election Officer Dashboard..." />;
  }

  const { stats, shift_stats: shiftStats, elections, positions, recent_logs: recentLogs } = data;

  return (
    <div>
      <section className="card admin-hero mb-2">
        <div className="flex-row justify-between">
          <div>
            <span className="hero-kicker">
              <Shield size={14} />
              Welcome, {user?.name || 'Election Officer'}
            </span>
            <h1>Election Officer Dashboard</h1>
            <p>
              Oversee Shift 1 &amp; Shift 2 elections, verify tallies, manage voters &amp;
              candidates, and monitor audit activity.
            </p>
          </div>
          <div className="hero-actions">
            <Link to="/admin/elections" className="btn btn-white">
              <CalendarCheck2 size={16} />
              <span>Manage Elections</span>
            </Link>
            <Link to="/admin/candidates" className="btn btn-glass">
              <UserCheck size={16} />
              <span>Candidates</span>
            </Link>
            <Link to="/admin/students/upload" className="btn btn-glass">
              <FileSpreadsheet size={16} />
              <span>Upload CSV</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="stats-grid">
        <StatCard
          icon={Users}
          label="Active Students"
          value={stats.total_students}
          sub={`${stats.all_students} total registered`}
          accent="royal"
        />
        <StatCard
          icon={Shield}
          label="Administrators"
          value={stats.total_admins}
          sub="Active election officers"
          accent="navy"
        />
        <StatCard
          icon={Lock}
          label="Active Elections"
          value={stats.active_elections}
          sub={`${stats.total_elections} total elections`}
          accent="emerald"
        />
        <StatCard
          icon={UserCheck}
          label="Total Candidates"
          value={stats.total_candidates}
          sub={`${stats.active_candidates} active on ballots`}
          accent="purple"
        />
        <StatCard
          icon={Vote}
          label="Total Votes Cast"
          value={stats.total_votes}
          sub={`${stats.turnout_pct}% student turnout`}
          accent="amber"
        />
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-top">
            <div>
              <h2>Overall Voter Turnout</h2>
              <p className="small-meta">
                {stats.unique_voters} of {stats.total_students} active students have voted
              </p>
            </div>
            <span className="badge badge-published">{stats.turnout_pct}% Turnout</span>
          </div>
          <TurnoutDoughnutChart
            uniqueVoters={stats.unique_voters}
            totalStudents={stats.total_students}
          />
        </div>

        <div className="card">
          <div className="card-top">
            <div>
              <h2>Shift 1 &amp; Shift 2 Statistics</h2>
              <p className="small-meta">
                Shift 1: {shiftStats.shift_1.voted}/{shiftStats.shift_1.students} (
                {shiftStats.shift_1.turnout_pct}%) &bull; Shift 2: {shiftStats.shift_2.voted}/
                {shiftStats.shift_2.students} ({shiftStats.shift_2.turnout_pct}%)
              </p>
            </div>
          </div>
          <ShiftComparisonChart shiftStats={shiftStats} />
        </div>
      </section>

      <section className="card">
        <div className="card-top">
          <div>
            <h2>Election &amp; Result Controls</h2>
            <p className="small-meta">
              Status lifecycle: Draft &rarr; Open &rarr; Closed &rarr; Rechecking &rarr; Published
            </p>
          </div>
          <div className="flex-row">
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
              />
              <input
                type="search"
                className="input-control"
                style={{ paddingLeft: '2rem', minWidth: '220px' }}
                placeholder="Search elections..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {filteredElections.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Election Title</th>
                  <th>Shift</th>
                  <th>Round</th>
                  <th>Votes</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredElections.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.title}</strong>
                      {e.archives_count > 0 && (
                        <div className="small-meta">{e.archives_count} archived round(s)</div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-shift">Shift {e.shift}</span>
                    </td>
                    <td>Round {e.voting_round}</td>
                    <td>{e.vote_count}</td>
                    <td>
                      <StatusBadge status={e.status} />
                    </td>
                    <td>
                      <div className="flex-row">
                        <Link to={`/admin/results/${e.id}`} className="btn btn-sm btn-secondary">
                          <BarChart3 size={14} />
                          <span>Results</span>
                        </Link>
                        {e.status === 'draft' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() =>
                              setConfirmModal({
                                title: 'Open Voting',
                                message: `Open "${e.title}" for student voting?`,
                                action: () => electionService.transitionStatus(e.id, 'open'),
                              })
                            }
                          >
                            Open Voting
                          </button>
                        )}
                        {e.status === 'open' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setConfirmModal({
                                title: 'Close Voting',
                                message: `Close voting for "${e.title}"? Students will no longer be able to vote.`,
                                action: () => electionService.transitionStatus(e.id, 'closed'),
                              })
                            }
                          >
                            Close Voting
                          </button>
                        )}
                        {(e.status === 'closed' || e.status === 'published') && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() =>
                              setConfirmModal({
                                title: 'Start Rechecking',
                                message:
                                  'Move this election to Under Rechecking? Results will be hidden from students until republished.',
                                action: () => electionService.transitionStatus(e.id, 'rechecking'),
                              })
                            }
                          >
                            Recheck
                          </button>
                        )}
                        {(e.status === 'closed' ||
                          e.status === 'rechecking' ||
                          (e.status === 'open' && e.voting_ended)) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-emerald"
                            onClick={() =>
                              setConfirmModal({
                                title: 'Publish Election Results',
                                message: `Publish official results for "${e.title}" to all students?`,
                                action: () => electionService.transitionStatus(e.id, 'published'),
                              })
                            }
                          >
                            {e.status === 'rechecking' ? 'Republish' : 'Publish'}
                          </button>
                        )}
                        {['closed', 'rechecking', 'published'].includes(e.status) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setConfirmModal({
                                title: 'Archive & Reopen Voting Round',
                                message:
                                  'This archives the current results snapshot, clears active session ballots for a new round, and reopens voting. Historical archives are preserved.',
                                action: () => electionService.reopenElection(e.id),
                              })
                            }
                          >
                            New Round
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No elections match your search.</p>
        )}
      </section>

      <section className="card">
        <div className="card-top">
          <div>
            <h2>Voting Positions &amp; Shift Assignment</h2>
            <p className="small-meta">Dynamically loaded from MongoDB across elections</p>
          </div>
          <Link to="/admin/candidates" className="btn btn-sm btn-secondary">
            Assign Candidates
          </Link>
        </div>

        {elections.length > 0 && (
          <form onSubmit={handleAddPosition} className="form-grid mb-2">
            <div className="form-group">
              <label htmlFor="dash_pos_election">Election</label>
              <select
                id="dash_pos_election"
                value={posElectionId}
                onChange={(e) => setPosElectionId(e.target.value)}
                required
              >
                {elections.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} (Shift {e.shift})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="dash_pos_title">Position Name</label>
              <input
                id="dash_pos_title"
                type="text"
                value={posTitle}
                onChange={(e) => setPosTitle(e.target.value)}
                placeholder="e.g. Treasurer, Joint Secretary"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="dash_pos_shift">Shift Eligibility</label>
              <select
                id="dash_pos_shift"
                value={posShift}
                onChange={(e) => setPosShift(e.target.value)}
              >
                <option value="both">Both Shifts</option>
                <option value="shift_1">Shift 1 Only</option>
                <option value="shift_2">Shift 2 Only</option>
              </select>
            </div>
            <div className="form-group">
              <button type="submit" className="btn btn-primary">
                <Plus size={16} />
                <span>Add Position</span>
              </button>
            </div>
          </form>
        )}

        {positions.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Position</th>
                  <th>Election</th>
                  <th>Shift Eligibility</th>
                  <th>Candidates / Votes</th>
                  <th>Status</th>
                  <th>Toggle</th>
                </tr>
              </thead>
              <tbody>
                {positions.slice(0, 12).map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.title}</strong>
                    </td>
                    <td className="small-meta">{p.election_title}</td>
                    <td>{p.shift_label}</td>
                    <td>
                      {p.candidate_count} cand. &bull; {p.vote_count} votes
                    </td>
                    <td>
                      <StatusBadge
                        status={p.is_active ? 'active' : 'inactive'}
                        label={p.is_active ? 'Enabled' : 'Disabled'}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => handleTogglePost(p.id)}
                      >
                        {p.is_active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No voting positions configured yet.</p>
        )}
      </section>

      <section className="card">
        <div className="card-top">
          <div>
            <h2>Recent Administrative Activities</h2>
            <p className="small-meta">Latest audit log entries</p>
          </div>
          <Link to="/admin/audit" className="btn btn-sm btn-secondary">
            <ClipboardList size={14} />
            <span>Full Audit Log</span>
          </Link>
        </div>

        {recentLogs.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time (IST)</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Target</th>
                </tr>
              </thead>
              <tbody>
                {recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="small-meta">{formatIST(log.created_at, true)}</td>
                    <td>
                      <span className="badge badge-shift">{log.actor_role}</span>
                    </td>
                    <td>
                      <strong>{log.action}</strong>
                    </td>
                    <td>{log.target_type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No audit events recorded yet.</p>
        )}
      </section>

      <Modal
        isOpen={Boolean(confirmModal)}
        onClose={() => !busy && setConfirmModal(null)}
        title={confirmModal?.title || 'Confirm Action'}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => setConfirmModal(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={executeConfirmedAction}
            >
              {busy ? 'Processing...' : 'Confirm'}
            </button>
          </>
        }
      >
        <p>{confirmModal?.message}</p>
      </Modal>
    </div>
  );
}

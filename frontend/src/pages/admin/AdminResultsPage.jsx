import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Download, History, Printer, RefreshCw } from 'lucide-react';
import { electionService, resultsService } from '../../services/electionService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatIST, getInitials, getPhotoUrl } from '../../utils/formatters';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  PositionTotalsChart,
  PostVotesBarChart,
  ShiftComparisonChart,
  TurnoutDoughnutChart,
} from '../../components/results/ResultsCharts';

export default function AdminResultsPage() {
  const { electionId } = useParams();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adjustments, setAdjustments] = useState({}); // { [candId]: { new_count, reason } }
  const [confirmModal, setConfirmModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadResults = useCallback(async () => {
    try {
      const res = await resultsService.getAdminResults(electionId);
      setData(res);
      const initAdj = {};
      res.posts?.forEach((post) => {
        post.candidates?.forEach((c) => {
          initAdj[c.candidate_id] = { new_count: String(c.votes), reason: '' };
        });
      });
      setAdjustments(initAdj);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load election results.'));
    } finally {
      setLoading(false);
    }
  }, [electionId]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const handleAdjustSubmit = async (e, postId, candidateId) => {
    e.preventDefault();
    const entry = adjustments[candidateId];
    if (!entry) return;
    try {
      const res = await resultsService.adjustVotes(electionId, {
        post_id: postId,
        candidate_id: candidateId,
        new_count: Number(entry.new_count),
        reason: entry.reason || 'Admin recheck verification',
      });
      toast.success(res.message);
      await loadResults();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to adjust votes.'));
    }
  };

  const executeConfirmed = async () => {
    if (!confirmModal) return;
    setBusy(true);
    try {
      const res = await confirmModal.action();
      toast.success(res.message || 'Status updated.');
      setConfirmModal(null);
      await loadResults();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update election.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSpinner fullPage label="Loading election results & rechecking tools..." />;
  if (error || !data) {
    return (
      <div className="card">
        <div className="alert alert-error mb-2">{error || 'Election not found.'}</div>
        <Link to="/admin" className="btn btn-secondary">
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    );
  }

  const { election, total_students, unique_voters, turnout_pct, shift_stats, posts, archives } = data;
  const canRecheckAdjust = ['closed', 'rechecking'].includes(election.status);

  return (
    <div>
      <div className="print-only-header">
        <h1>The New College (Autonomous), Chennai – 600 014</h1>
        <p>
          {election.title} (Shift {election.shift}, Round {election.voting_round}) &ndash;
          Turnout: {unique_voters} / {total_students} ({turnout_pct}%)
        </p>
      </div>

      <div className="page-header no-print">
        <div>
          <div className="badge-group mb-1">
            <span className="badge badge-shift">Shift {election.shift}</span>
            <StatusBadge status={election.status} />
            <span className="badge badge-draft">Round {election.voting_round}</span>
          </div>
          <h1>{election.title} &ndash; Results &amp; Rechecking</h1>
          <p className="muted">
            Turnout:{' '}
            <strong>
              {unique_voters} / {total_students} ({turnout_pct}%)
            </strong>
          </p>
        </div>

        <div className="hero-actions">
          {['closed', 'published'].includes(election.status) && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                setConfirmModal({
                  title: 'Start Rechecking',
                  message:
                    'Move this election to Under Rechecking? Student access to published results will pause until republished.',
                  action: () => electionService.transitionStatus(election.id, 'rechecking'),
                })
              }
            >
              Start Rechecking
            </button>
          )}
          {(['closed', 'rechecking'].includes(election.status) ||
            (election.status === 'open' && election.voting_ended)) && (
            <button
              type="button"
              className="btn btn-emerald"
              onClick={() =>
                setConfirmModal({
                  title: 'Publish Election Results',
                  message: 'Publish verified results to all students?',
                  action: () => electionService.transitionStatus(election.id, 'published'),
                })
              }
            >
              {election.status === 'rechecking' ? 'Republish Results' : 'Publish Results'}
            </button>
          )}
          {['closed', 'rechecking', 'published'].includes(election.status) && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() =>
                setConfirmModal({
                  title: 'Archive & Reopen Voting Round',
                  message:
                    'Archive current results into historical records, clear active session votes, and reopen voting for a new round?',
                  action: () => electionService.reopenElection(election.id),
                })
              }
            >
              <RefreshCw size={15} />
              <span>Reopen / New Round</span>
            </button>
          )}
          <a href={resultsService.getAdminCsvUrl(election.id)} className="btn btn-secondary">
            <Download size={16} />
            <span>CSV</span>
          </a>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print / PDF</span>
          </button>
          <Link to="/admin" className="btn btn-primary">
            <ArrowLeft size={16} />
            <span>Dashboard</span>
          </Link>
        </div>
      </div>

      <section className="grid-3 no-print">
        <div className="card">
          <h3>Overall Turnout</h3>
          <TurnoutDoughnutChart uniqueVoters={unique_voters} totalStudents={total_students} />
        </div>
        <div className="card">
          <h3>Shift Breakdown</h3>
          <ShiftComparisonChart shiftStats={shift_stats} />
        </div>
        <div className="card">
          <h3>Position Totals</h3>
          <PositionTotalsChart posts={posts} />
        </div>
      </section>

      {posts.map((post) => (
        <section key={post.post_id} className="card">
          <div className="card-top">
            <div>
              <h2>{post.post_title}</h2>
              <p className="small-meta">Total Votes Cast: {post.total_votes}</p>
            </div>
            <span className="badge badge-published">
              <Award size={14} />
              <span>{post.outcome}</span>
            </span>
          </div>

          <div className="grid-2">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Dept / Class</th>
                    <th>Votes</th>
                    <th>Share</th>
                    {canRecheckAdjust && <th className="no-print">Recheck / Adjust</th>}
                  </tr>
                </thead>
                <tbody>
                  {post.candidates.map((c) => {
                    const photoUrl = getPhotoUrl(c.photo);
                    const adj = adjustments[c.candidate_id] || { new_count: String(c.votes), reason: '' };
                    return (
                      <tr key={c.candidate_id} className={c.is_winner ? 'winner-row' : ''}>
                        <td>
                          <div className="result-candidate-cell">
                            {photoUrl ? (
                              <img
                                src={photoUrl}
                                alt={c.name}
                                className="result-candidate-photo"
                              />
                            ) : (
                              <div className="result-candidate-avatar" aria-hidden="true">
                                {getInitials(c.name)}
                              </div>
                            )}
                            <div>
                              <strong>{c.name}</strong>
                              {c.is_winner && (
                                <span className="badge badge-voted" style={{ marginLeft: '0.4rem' }}>
                                  {post.is_tie ? 'Tie' : 'Winner'}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          {c.department} ({c.year})
                        </td>
                        <td>
                          <strong>{c.votes}</strong>
                        </td>
                        <td>{c.percentage}%</td>
                        {canRecheckAdjust && (
                          <td className="no-print">
                            <form
                              onSubmit={(e) => handleAdjustSubmit(e, post.post_id, c.candidate_id)}
                              className="flex-row"
                            >
                              <input
                                type="number"
                                min={0}
                                className="input-control"
                                style={{ width: '74px', padding: '0.35rem 0.5rem' }}
                                value={adj.new_count}
                                onChange={(e) =>
                                  setAdjustments((prev) => ({
                                    ...prev,
                                    [c.candidate_id]: { ...adj, new_count: e.target.value },
                                  }))
                                }
                                required
                              />
                              <input
                                type="text"
                                placeholder="Audit reason"
                                className="input-control"
                                style={{ width: '125px', padding: '0.35rem 0.5rem' }}
                                value={adj.reason}
                                onChange={(e) =>
                                  setAdjustments((prev) => ({
                                    ...prev,
                                    [c.candidate_id]: { ...adj, reason: e.target.value },
                                  }))
                                }
                              />
                              <button type="submit" className="btn btn-sm btn-secondary">
                                Update
                              </button>
                            </form>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="no-print">
              <PostVotesBarChart postTitle={post.post_title} candidates={post.candidates} />
            </div>
          </div>
        </section>
      ))}

      {archives && archives.length > 0 && (
        <section className="card no-print">
          <div className="card-top">
            <div>
              <h2>Archived Historical Rounds ({archives.length})</h2>
              <p className="small-meta">
                Preserved snapshots from previous voting rounds before reopening
              </p>
            </div>
            <History size={20} color="#64748b" />
          </div>

          <div className="form-stack">
            {archives.map((arc) => (
              <details
                key={arc.id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '0.85rem 1rem',
                  background: 'var(--surface-muted)',
                }}
              >
                <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--navy)' }}>
                  Round {arc.voting_round} &ndash; Archived {formatIST(arc.archived_at)} (
                  {arc.archived_votes_count} votes, {arc.archived_voters_count} voters)
                </summary>
                <div className="mt-2">
                  {arc.posts_snapshot?.map((ap) => (
                    <p key={ap.post_id} className="small-meta">
                      <strong>{ap.post_title}:</strong> {ap.outcome} ({ap.total_votes} votes)
                    </p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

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
              onClick={executeConfirmed}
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

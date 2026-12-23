import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarPlus,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { electionService } from '../../services/electionService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatIST } from '../../utils/formatters';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const INITIAL_ELECTION = {
  title: '',
  description: '',
  shift: '1',
  start_time: '',
  end_time: '',
  seed_posts: true,
};

export default function ManageElectionsPage() {
  const toast = useToast();
  const [elections, setElections] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState(INITIAL_ELECTION);
  const [creating, setCreating] = useState(false);

  const [editElection, setEditElection] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Per-election new post inputs: { [electionId]: { title, shift_assignment } }
  const [newPostInputs, setNewPostInputs] = useState({});
  const [editPost, setEditPost] = useState(null);

  const [confirmModal, setConfirmModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadElections = useCallback(async () => {
    try {
      const res = await electionService.listElections();
      setElections(res.elections || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load elections.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadElections();
  }, [loadElections]);

  const handleCreateElection = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await electionService.createElection({
        ...form,
        shift: Number(form.shift),
      });
      toast.success(res.message || 'Election created.');
      setForm(INITIAL_ELECTION);
      await loadElections();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create election.'));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveElectionEdit = async (e) => {
    e.preventDefault();
    if (!editElection) return;
    setSavingEdit(true);
    try {
      const res = await electionService.updateElection(editElection.id, {
        title: editElection.title,
        description: editElection.description,
        shift: Number(editElection.shift),
        start_time: editElection.start_time_local,
        end_time: editElection.end_time_local,
      });
      toast.success(res.message || 'Election updated.');
      setEditElection(null);
      await loadElections();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update election.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddPost = async (e, electionId) => {
    e.preventDefault();
    const input = newPostInputs[electionId] || { title: '', shift_assignment: 'both' };
    if (!input.title.trim()) return;
    try {
      const res = await electionService.createPost({
        election_id: electionId,
        title: input.title.trim(),
        shift_assignment: input.shift_assignment || 'both',
      });
      toast.success(res.message || 'Position added.');
      setNewPostInputs((prev) => ({ ...prev, [electionId]: { title: '', shift_assignment: 'both' } }));
      await loadElections();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add position.'));
    }
  };

  const handleSeedPosts = async (electionId) => {
    try {
      const res = await electionService.seedDefaultPosts(electionId);
      toast.success(res.message);
      await loadElections();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to seed standard posts.'));
    }
  };

  const handleSavePostEdit = async (e) => {
    e.preventDefault();
    if (!editPost) return;
    try {
      const res = await electionService.updatePost(editPost.id, {
        title: editPost.title,
        shift_assignment: editPost.shift_assignment,
      });
      toast.success(res.message);
      setEditPost(null);
      await loadElections();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update position.'));
    }
  };

  const handleTogglePost = async (postId) => {
    try {
      const res = await electionService.togglePost(postId);
      toast.success(res.message);
      await loadElections();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to toggle position.'));
    }
  };

  const executeConfirmed = async () => {
    if (!confirmModal) return;
    setBusy(true);
    try {
      const res = await confirmModal.action();
      toast.success(res.message || 'Action completed.');
      setConfirmModal(null);
      await loadElections();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Action failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Manage Elections &amp; Voting Positions</h1>
          <p className="muted">
            Configure Shift 1 &amp; Shift 2 schedules (Asia/Kolkata IST), manage voting positions,
            and control election lifecycles.
          </p>
        </div>
      </div>

      <section className="card">
        <div className="card-top">
          <h2>Create New Election</h2>
          <CalendarPlus size={20} color="#2563eb" />
        </div>
        <form onSubmit={handleCreateElection} className="form-grid">
          <div className="form-group">
            <label htmlFor="el_title">Election Title</label>
            <input
              id="el_title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Student Council Election 2026"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="el_shift">Shift</label>
            <select
              id="el_shift"
              value={form.shift}
              onChange={(e) => setForm((p) => ({ ...p, shift: e.target.value }))}
            >
              <option value="1">Shift 1</option>
              <option value="2">Shift 2</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="el_start">Start Time (IST)</label>
            <input
              id="el_start"
              type="datetime-local"
              value={form.start_time}
              onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="el_end">End Time (IST)</label>
            <input
              id="el_end"
              type="datetime-local"
              value={form.end_time}
              onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
              required
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="el_desc">Description</label>
            <input
              id="el_desc"
              type="text"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Annual student leader election for Shift 1 / Shift 2"
            />
          </div>
          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.seed_posts}
                onChange={(e) => setForm((p) => ({ ...p, seed_posts: e.target.checked }))}
              />
              <span>Automatically add all 8 standard voting positions</span>
            </label>
          </div>
          <div className="form-group">
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Plus size={16} />
              <span>{creating ? 'Creating...' : 'Create Draft Election'}</span>
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <LoadingSpinner label="Loading elections..." />
      ) : elections.length > 0 ? (
        elections.map((e) => {
          const postDraft = newPostInputs[e.id] || { title: '', shift_assignment: 'both' };
          return (
            <section key={e.id} className="card">
              <div className="card-top">
                <div>
                  <div className="badge-group mb-1">
                    <span className="badge badge-shift">Shift {e.shift}</span>
                    <StatusBadge status={e.status} />
                    <span className="badge badge-draft">Round {e.voting_round}</span>
                  </div>
                  <h2>{e.title}</h2>
                  {e.description && <p className="small-meta">{e.description}</p>}
                  <p className="small-meta">
                    Schedule (IST): {formatIST(e.start_time)} &ndash; {formatIST(e.end_time)}
                  </p>
                </div>

                <div className="flex-row">
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setEditElection({ ...e, shift: String(e.shift) })}
                  >
                    <Edit3 size={14} />
                    <span>Edit</span>
                  </button>
                  <Link to={`/admin/results/${e.id}`} className="btn btn-sm btn-secondary">
                    <BarChart3 size={14} />
                    <span>Results</span>
                  </Link>
                  {e.status === 'draft' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() =>
                          setConfirmModal({
                            title: 'Open Election',
                            message: `Open "${e.title}" for voting?`,
                            action: () => electionService.transitionStatus(e.id, 'open'),
                          })
                        }
                      >
                        Open Election
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          setConfirmModal({
                            title: 'Delete Draft Election',
                            message: `Permanently delete draft election "${e.title}" and its posts?`,
                            action: () => electionService.deleteDraft(e.id),
                          })
                        }
                      >
                        <Trash2 size={14} />
                        <span>Delete Draft</span>
                      </button>
                    </>
                  )}
                  {e.status === 'open' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        setConfirmModal({
                          title: 'Close Election',
                          message: `Close voting for "${e.title}"?`,
                          action: () => electionService.transitionStatus(e.id, 'closed'),
                        })
                      }
                    >
                      Close Election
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
                            'Move election to Under Rechecking? Student access to results will pause until republished.',
                          action: () => electionService.transitionStatus(e.id, 'rechecking'),
                        })
                      }
                    >
                      Start Rechecking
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
                          title: 'Publish Results',
                          message: `Publish results for "${e.title}" to students?`,
                          action: () => electionService.transitionStatus(e.id, 'published'),
                        })
                      }
                    >
                      {e.status === 'rechecking' ? 'Republish Results' : 'Publish Results'}
                    </button>
                  )}
                  {['closed', 'rechecking', 'published'].includes(e.status) && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        setConfirmModal({
                          title: 'Archive & Reopen Voting',
                          message:
                            'Archive current results into historical snapshots, clear active ballots, and reopen for a new voting round?',
                          action: () => electionService.reopenElection(e.id),
                        })
                      }
                    >
                      Reopen / New Round
                    </button>
                  )}
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem', marginTop: '0.5rem' }}>
                <div className="flex-row justify-between mb-1">
                  <h3>Voting Positions ({e.posts.length})</h3>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => handleSeedPosts(e.id)}
                  >
                    <Sparkles size={14} />
                    <span>Seed 8 Standard Posts</span>
                  </button>
                </div>

                {e.posts.length > 0 && (
                  <div className="table-wrap mb-2">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Position Title</th>
                          <th>Shift Eligibility</th>
                          <th>Candidates</th>
                          <th>Votes</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {e.posts.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <strong>{p.title}</strong>
                            </td>
                            <td>{p.shift_label}</td>
                            <td>{p.candidate_count}</td>
                            <td>{p.vote_count}</td>
                            <td>
                              <StatusBadge
                                status={p.is_active ? 'active' : 'inactive'}
                                label={p.is_active ? 'Enabled' : 'Disabled'}
                              />
                            </td>
                            <td>
                              <div className="flex-row">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-secondary"
                                  onClick={() => setEditPost({ ...p })}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline"
                                  onClick={() => handleTogglePost(p.id)}
                                >
                                  {p.is_active ? 'Disable' : 'Enable'}
                                </button>
                                {p.vote_count === 0 && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-danger"
                                    onClick={() =>
                                      setConfirmModal({
                                        title: 'Delete Position',
                                        message: `Delete position "${p.title}" and its unvoted candidates?`,
                                        action: () => electionService.deletePost(p.id),
                                      })
                                    }
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <form onSubmit={(ev) => handleAddPost(ev, e.id)} className="form-grid">
                  <div className="form-group">
                    <label>Add Custom Position</label>
                    <input
                      type="text"
                      placeholder="e.g. Treasurer, Joint Secretary"
                      value={postDraft.title}
                      onChange={(ev) =>
                        setNewPostInputs((prev) => ({
                          ...prev,
                          [e.id]: { ...postDraft, title: ev.target.value },
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Shift Assignment</label>
                    <select
                      value={postDraft.shift_assignment}
                      onChange={(ev) =>
                        setNewPostInputs((prev) => ({
                          ...prev,
                          [e.id]: { ...postDraft, shift_assignment: ev.target.value },
                        }))
                      }
                    >
                      <option value="both">Both Shifts</option>
                      <option value="shift_1">Shift 1 Only</option>
                      <option value="shift_2">Shift 2 Only</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <button type="submit" className="btn btn-secondary">
                      <Plus size={15} />
                      <span>Add Position</span>
                    </button>
                  </div>
                </form>
              </div>
            </section>
          );
        })
      ) : (
        <div className="card">
          <p className="muted">No elections have been created yet.</p>
        </div>
      )}

      <Modal
        isOpen={Boolean(editElection)}
        onClose={() => !savingEdit && setEditElection(null)}
        title="Edit Election Details"
      >
        {editElection && (
          <form onSubmit={handleSaveElectionEdit} className="form-stack">
            <div className="form-group">
              <label>Title</label>
              <input
                type="text"
                value={editElection.title}
                onChange={(e) => setEditElection((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <input
                type="text"
                value={editElection.description}
                onChange={(e) => setEditElection((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label>Shift</label>
              <select
                value={editElection.shift}
                onChange={(e) => setEditElection((p) => ({ ...p, shift: e.target.value }))}
              >
                <option value="1">Shift 1</option>
                <option value="2">Shift 2</option>
              </select>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>Start Time (IST)</label>
                <input
                  type="datetime-local"
                  value={editElection.start_time_local}
                  onChange={(e) =>
                    setEditElection((p) => ({ ...p, start_time_local: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label>End Time (IST)</label>
                <input
                  type="datetime-local"
                  value={editElection.end_time_local}
                  onChange={(e) =>
                    setEditElection((p) => ({ ...p, end_time_local: e.target.value }))
                  }
                  required
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditElection(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(editPost)}
        onClose={() => setEditPost(null)}
        title="Edit Voting Position"
      >
        {editPost && (
          <form onSubmit={handleSavePostEdit} className="form-stack">
            <div className="form-group">
              <label>Position Title</label>
              <input
                type="text"
                value={editPost.title}
                onChange={(e) => setEditPost((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label>Shift Eligibility</label>
              <select
                value={editPost.shift_assignment}
                onChange={(e) =>
                  setEditPost((p) => ({ ...p, shift_assignment: e.target.value }))
                }
              >
                <option value="both">Both Shifts</option>
                <option value="shift_1">Shift 1 Only</option>
                <option value="shift_2">Shift 2 Only</option>
              </select>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditPost(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Position
              </button>
            </div>
          </form>
        )}
      </Modal>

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

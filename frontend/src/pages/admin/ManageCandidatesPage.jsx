import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { electionService } from '../../services/electionService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import CandidateCard from '../../components/candidates/CandidateCard';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const INITIAL_CANDIDATE = {
  post_id: '',
  name: '',
  department: '',
  year: '',
  manifesto: '',
  photo: null,
};

export default function ManageCandidatesPage() {
  const toast = useToast();
  const [candidates, setCandidates] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({ search: '', post_id: '', status: '' });
  const [form, setForm] = useState(INITIAL_CANDIDATE);
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadCandidates = useCallback(async () => {
    try {
      const res = await electionService.listCandidates(filters);
      setCandidates(res.candidates || []);
      setPosts(res.posts || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load candidates.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadCandidates();
  }, [loadCandidates]);

  const validateFile = (file) => {
    if (!file) return true;
    const validTypes = ['image/jpeg', 'image/png'];
    if (!validTypes.includes(file.type) && !/\.(jpe?g|png)$/i.test(file.name)) {
      toast.error('Only JPG and PNG images are allowed.');
      return false;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image exceeds the 2 MB size limit.');
      return false;
    }
    return true;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!validateFile(form.photo)) return;

    setCreating(true);
    try {
      const fd = new FormData();
      fd.append('post_id', form.post_id);
      fd.append('name', form.name);
      fd.append('department', form.department);
      fd.append('year', form.year);
      fd.append('manifesto', form.manifesto);
      if (form.photo) fd.append('photo', form.photo);

      const res = await electionService.createCandidate(fd);
      toast.success(res.message || 'Candidate added.');
      setForm(INITIAL_CANDIDATE);
      await loadCandidates();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add candidate.'));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing || !validateFile(editing.newPhoto)) return;

    setSavingEdit(true);
    try {
      const fd = new FormData();
      fd.append('post_id', editing.post_id);
      fd.append('name', editing.name);
      fd.append('department', editing.department);
      fd.append('year', editing.year);
      fd.append('manifesto', editing.manifesto);
      if (editing.newPhoto) fd.append('photo', editing.newPhoto);
      if (editing.remove_photo) fd.append('remove_photo', '1');

      const res = await electionService.updateCandidate(editing.id, fd);
      toast.success(res.message || 'Candidate updated.');
      setEditing(null);
      await loadCandidates();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update candidate.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggle = async (candidateId) => {
    try {
      const res = await electionService.toggleCandidate(candidateId);
      toast.success(res.message);
      await loadCandidates();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update candidate status.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await electionService.deleteCandidate(deleteTarget.id);
      toast.success(res.message);
      setDeleteTarget(null);
      await loadCandidates();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete candidate.'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Manage Candidates</h1>
          <p className="muted">
            Add candidates, assign voting positions, manage manifestos, and upload JPG/PNG photos.
          </p>
        </div>
      </div>

      <section className="card">
        <div className="card-top">
          <h2>Add New Candidate</h2>
          <UserPlus size={20} color="#2563eb" />
        </div>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group">
            <label htmlFor="c_post">Election &amp; Position</label>
            <select
              id="c_post"
              value={form.post_id}
              onChange={(e) => setForm((p) => ({ ...p, post_id: e.target.value }))}
              required
            >
              <option value="">-- Select Position --</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.election_title} &ndash; {p.title}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="c_name">Candidate Name</label>
            <input
              id="c_name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="c_dept">Department</label>
            <input
              id="c_dept"
              type="text"
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              placeholder="BCA"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="c_year">Class / Year</label>
            <input
              id="c_year"
              type="text"
              value={form.year}
              onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
              placeholder="III BCA"
              required
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="c_manifesto">Manifesto</label>
            <textarea
              id="c_manifesto"
              rows={2}
              value={form.manifesto}
              onChange={(e) => setForm((p) => ({ ...p, manifesto: e.target.value }))}
              placeholder="Key promises, leadership goals, and student welfare vision"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="c_photo">Candidate Photo (JPG or PNG, max 2 MB)</label>
            <input
              id="c_photo"
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={(e) => setForm((p) => ({ ...p, photo: e.target.files?.[0] || null }))}
            />
          </div>
          <div className="form-group">
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Plus size={16} />
              <span>{creating ? 'Adding Candidate...' : 'Add Candidate'}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-top">
          <h2>Candidate Directory ({candidates.length})</h2>
        </div>

        <div className="form-grid mb-2">
          <div className="form-group">
            <label>Search</label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
              />
              <input
                type="search"
                style={{ paddingLeft: '2rem' }}
                placeholder="Name, department, position..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Filter by Position</label>
            <select
              value={filters.post_id}
              onChange={(e) => setFilters((p) => ({ ...p, post_id: e.target.value }))}
            >
              <option value="">All Positions</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.election_title} &ndash; {p.title}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading candidates..." />
        ) : candidates.length > 0 ? (
          <div className="candidate-grid">
            {candidates.map((c) => (
              <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <CandidateCard candidate={c} postTitle={`${c.post_title} • ${c.election_title}`} readOnly />
                <div className="flex-row justify-between" style={{ padding: '0 0.25rem' }}>
                  <div className="badge-group">
                    <StatusBadge
                      status={c.is_active ? 'active' : 'inactive'}
                      label={c.is_active ? 'Active' : 'Inactive'}
                    />
                    <span className="small-meta">{c.vote_count} vote(s)</span>
                  </div>
                  <div className="flex-row">
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() =>
                        setEditing({ ...c, newPhoto: null, remove_photo: false })
                      }
                    >
                      <Edit3 size={14} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => handleToggle(c.id)}
                    >
                      {c.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    {c.vote_count === 0 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => setDeleteTarget(c)}
                        aria-label={`Delete ${c.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No candidates match the selected filters.</p>
        )}
      </section>

      <Modal
        isOpen={Boolean(editing)}
        onClose={() => !savingEdit && setEditing(null)}
        title={`Edit Candidate: ${editing?.name || ''}`}
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="form-stack">
            <div className="form-group">
              <label>Election &amp; Position</label>
              <select
                value={editing.post_id}
                onChange={(e) => setEditing((p) => ({ ...p, post_id: e.target.value }))}
                required
              >
                {posts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.election_title} &ndash; {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Candidate Name</label>
              <input
                type="text"
                value={editing.name}
                onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>Department</label>
                <input
                  type="text"
                  value={editing.department}
                  onChange={(e) => setEditing((p) => ({ ...p, department: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>Class / Year</label>
                <input
                  type="text"
                  value={editing.year}
                  onChange={(e) => setEditing((p) => ({ ...p, year: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="form-group">
              <label>Manifesto</label>
              <textarea
                rows={3}
                value={editing.manifesto}
                onChange={(e) => setEditing((p) => ({ ...p, manifesto: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label>Replace Photo (JPG/PNG, max 2 MB)</label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={(e) =>
                  setEditing((p) => ({ ...p, newPhoto: e.target.files?.[0] || null }))
                }
              />
            </div>
            {editing.photo && (
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={editing.remove_photo}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, remove_photo: e.target.checked }))
                  }
                />
                <span>Remove existing profile photo</span>
              </label>
            )}
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditing(null)}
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
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Candidate"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={handleDelete}>
              Delete Candidate
            </button>
          </>
        }
      >
        <p>
          Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action is
          only allowed because 0 votes have been cast for them.
        </p>
      </Modal>
    </div>
  );
}

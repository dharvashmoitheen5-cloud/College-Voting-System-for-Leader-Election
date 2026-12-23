import React, { useCallback, useEffect, useState } from 'react';
import { Shield, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const INITIAL_ADMIN = { roll_no: '', name: '', email: '', password: '' };

export default function ManageAdminsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(INITIAL_ADMIN);
  const [creating, setCreating] = useState(false);

  const loadAdmins = useCallback(async () => {
    try {
      const res = await adminService.listAdmins();
      setAdmins(res.admins || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load administrators.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await adminService.createAdmin(form);
      toast.success(res.message || 'Administrator created.');
      setForm(INITIAL_ADMIN);
      await loadAdmins();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create administrator.'));
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (adminId) => {
    try {
      const res = await adminService.toggleAdmin(adminId);
      toast.success(res.message);
      await loadAdmins();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update administrator status.'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Manage Administrators</h1>
          <p className="muted">Only existing administrators can provision or toggle admin accounts.</p>
        </div>
      </div>

      <section className="card">
        <div className="card-top">
          <h2>Create New Admin Account</h2>
          <UserPlus size={20} color="#2563eb" />
        </div>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group">
            <label htmlFor="adm_roll">Admin ID</label>
            <input
              id="adm_roll"
              type="text"
              value={form.roll_no}
              onChange={(e) => setForm((p) => ({ ...p, roll_no: e.target.value }))}
              placeholder="ADMIN002"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="adm_name">Full Name</label>
            <input
              id="adm_name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="adm_email">Email</label>
            <input
              id="adm_email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="adm_pw">Initial Password</label>
            <input
              id="adm_pw"
              type="password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              minLength={6}
              required
            />
          </div>
          <div className="form-group">
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Shield size={16} />
              <span>{creating ? 'Creating...' : 'Create Admin'}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Existing Administrators ({admins.length})</h2>
        {loading ? (
          <LoadingSpinner label="Loading administrators..." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Admin ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => {
                  const isSelf = user?.id === a.id;
                  return (
                    <tr key={a.id}>
                      <td>
                        <strong>{a.roll_no}</strong>
                        {isSelf && (
                          <span className="badge badge-published" style={{ marginLeft: '0.45rem' }}>
                            You
                          </span>
                        )}
                      </td>
                      <td>{a.name}</td>
                      <td>{a.email}</td>
                      <td>
                        <StatusBadge
                          status={a.is_active ? 'active' : 'inactive'}
                          label={a.is_active ? 'Active' : 'Inactive'}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          disabled={isSelf}
                          title={isSelf ? 'You cannot deactivate your own account' : undefined}
                          onClick={() => handleToggle(a.id)}
                        >
                          {a.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

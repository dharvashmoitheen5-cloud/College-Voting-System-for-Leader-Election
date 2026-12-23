import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Search } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatIST } from '../../utils/formatters';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function AuditLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', role: '', target_type: '' });

  const loadLogs = useCallback(async () => {
    try {
      const res = await adminService.listAuditLogs(filters);
      setLogs(res.logs || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>System Audit Logs</h1>
          <p className="muted">
            Showing up to 200 most recent security, authentication, and administrative events.
          </p>
        </div>
        <ClipboardList size={26} color="#2563eb" />
      </div>

      <section className="card">
        <div className="form-grid mb-2">
          <div className="form-group">
            <label>Search Logs</label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
              />
              <input
                type="search"
                style={{ paddingLeft: '2rem' }}
                placeholder="Action, target ID, actor ID..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Actor Role</label>
            <select
              value={filters.role}
              onChange={(e) => setFilters((p) => ({ ...p, role: e.target.value }))}
            >
              <option value="">All Roles</option>
              <option value="admin">Admin</option>
              <option value="student">Student</option>
              <option value="system">System</option>
              <option value="seed_script">Seed Script</option>
            </select>
          </div>
          <div className="form-group">
            <label>Target Type</label>
            <select
              value={filters.target_type}
              onChange={(e) => setFilters((p) => ({ ...p, target_type: e.target.value }))}
            >
              <option value="">All Targets</option>
              <option value="user">User</option>
              <option value="election">Election</option>
              <option value="post">Position</option>
              <option value="candidate">Candidate</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading audit log entries..." />
        ) : logs.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp (IST)</th>
                  <th>Actor Role</th>
                  <th>Actor ID</th>
                  <th>Action</th>
                  <th>Target</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="small-meta">{formatIST(log.created_at, true)}</td>
                    <td>
                      <span className="badge badge-shift">{log.actor_role}</span>
                    </td>
                    <td>
                      <code>{log.actor_id}</code>
                    </td>
                    <td>
                      <strong>{log.action}</strong>
                    </td>
                    <td>
                      {log.target_type}{' '}
                      {log.target_id && <code>({log.target_id})</code>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No audit log entries match the selected filters.</p>
        )}
      </section>
    </div>
  );
}

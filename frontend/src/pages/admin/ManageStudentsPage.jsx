import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, FileSpreadsheet, Plus, Search, UserPlus } from 'lucide-react';
import { studentService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const INITIAL_FORM = {
  roll_no: '',
  name: '',
  email: '',
  department: '',
  year: '',
  shift: '1',
  password: '',
};

export default function ManageStudentsPage() {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({ search: '', department: '', shift: '', status: '' });
  const [form, setForm] = useState(INITIAL_FORM);
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadStudents = useCallback(async () => {
    try {
      const res = await studentService.listStudents(filters);
      setStudents(res.students || []);
      setDepartments(res.departments || []);
      setTotal(res.total || 0);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load students.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await studentService.createStudent({
        ...form,
        shift: Number(form.shift),
      });
      toast.success(res.message || 'Student added.');
      setForm(INITIAL_FORM);
      await loadStudents();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create student.'));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await studentService.updateStudent(editing.id, {
        name: editing.name,
        email: editing.email,
        department: editing.department,
        year: editing.year,
        shift: Number(editing.shift),
      });
      toast.success(res.message || 'Student updated.');
      setEditing(null);
      await loadStudents();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update student.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggle = async (studentId) => {
    try {
      const res = await studentService.toggleStudent(studentId);
      toast.success(res.message);
      await loadStudents();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update student status.'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Manage Students</h1>
          <p className="muted">
            Add individual students, update records, search/filter directory, or toggle access.
          </p>
        </div>
        <Link to="/admin/students/upload" className="btn btn-primary">
          <FileSpreadsheet size={16} />
          <span>Bulk Upload CSV</span>
        </Link>
      </div>

      <section className="card">
        <div className="card-top">
          <h2>Add Individual Student</h2>
          <UserPlus size={20} color="#2563eb" />
        </div>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group">
            <label htmlFor="s_roll">Roll Number</label>
            <input
              id="s_roll"
              type="text"
              value={form.roll_no}
              onChange={(e) => setForm((p) => ({ ...p, roll_no: e.target.value }))}
              placeholder="2413181033001"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="s_name">Full Name</label>
            <input
              id="s_name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="s_email">Email</label>
            <input
              id="s_email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="s_dept">Department</label>
            <input
              id="s_dept"
              type="text"
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              placeholder="BCA"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="s_year">Class / Year</label>
            <input
              id="s_year"
              type="text"
              value={form.year}
              onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
              placeholder="III BCA"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="s_shift">Shift</label>
            <select
              id="s_shift"
              value={form.shift}
              onChange={(e) => setForm((p) => ({ ...p, shift: e.target.value }))}
            >
              <option value="1">Shift 1</option>
              <option value="2">Shift 2</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="s_pw">Initial Password</label>
            <input
              id="s_pw"
              type="password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              minLength={6}
              required
            />
          </div>
          <div className="form-group">
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Plus size={16} />
              <span>{creating ? 'Adding...' : 'Add Student'}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-top">
          <div>
            <h2>
              Student Directory ({students.length}
              {students.length !== total ? ` of ${total}` : ''})
            </h2>
          </div>
        </div>

        <div className="form-grid mb-2">
          <div className="form-group">
            <label htmlFor="f_search">Search</label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
              />
              <input
                id="f_search"
                type="search"
                style={{ paddingLeft: '2rem' }}
                placeholder="Roll no, name, email..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="f_dept">Department</label>
            <select
              id="f_dept"
              value={filters.department}
              onChange={(e) => setFilters((p) => ({ ...p, department: e.target.value }))}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="f_shift">Shift</label>
            <select
              id="f_shift"
              value={filters.shift}
              onChange={(e) => setFilters((p) => ({ ...p, shift: e.target.value }))}
            >
              <option value="">All Shifts</option>
              <option value="1">Shift 1</option>
              <option value="2">Shift 2</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="f_status">Status</label>
            <select
              id="f_status"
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
          <LoadingSpinner label="Loading students..." />
        ) : students.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department &amp; Class</th>
                  <th>Shift</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.roll_no}</strong>
                    </td>
                    <td>{s.name}</td>
                    <td className="small-meta">{s.email}</td>
                    <td>
                      {s.department} ({s.year})
                    </td>
                    <td>
                      <span className="badge badge-shift">Shift {s.shift}</span>
                    </td>
                    <td>
                      <StatusBadge
                        status={s.is_active ? 'active' : 'inactive'}
                        label={s.is_active ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td>
                      <div className="flex-row">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => setEditing({ ...s, shift: String(s.shift || 1) })}
                        >
                          <Edit3 size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => handleToggle(s.id)}
                        >
                          {s.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No student records match the selected filters.</p>
        )}
      </section>

      <Modal
        isOpen={Boolean(editing)}
        onClose={() => !savingEdit && setEditing(null)}
        title={`Edit Student: ${editing?.roll_no || ''}`}
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="form-stack">
            <div className="form-group">
              <label htmlFor="e_name">Full Name</label>
              <input
                id="e_name"
                type="text"
                value={editing.name}
                onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="e_email">Email</label>
              <input
                id="e_email"
                type="email"
                value={editing.email}
                onChange={(e) => setEditing((p) => ({ ...p, email: e.target.value }))}
              />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="e_dept">Department</label>
                <input
                  id="e_dept"
                  type="text"
                  value={editing.department}
                  onChange={(e) => setEditing((p) => ({ ...p, department: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="e_year">Class / Year</label>
                <input
                  id="e_year"
                  type="text"
                  value={editing.year}
                  onChange={(e) => setEditing((p) => ({ ...p, year: e.target.value }))}
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="e_shift">Shift</label>
              <select
                id="e_shift"
                value={editing.shift}
                onChange={(e) => setEditing((p) => ({ ...p, shift: e.target.value }))}
              >
                <option value="1">Shift 1</option>
                <option value="2">Shift 2</option>
              </select>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={savingEdit}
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
    </div>
  );
}

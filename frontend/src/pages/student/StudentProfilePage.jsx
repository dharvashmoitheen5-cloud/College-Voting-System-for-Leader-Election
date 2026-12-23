import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, KeyRound, ShieldCheck, User } from 'lucide-react';
import { studentService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { formatIST } from '../../utils/formatters';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function StudentProfilePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    studentService
      .getProfile()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Unable to load profile.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner fullPage label="Loading your profile..." />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const { student, participations } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Student Profile</h1>
          <p className="muted">Your registered academic details and secret-ballot participation log.</p>
        </div>
        <Link to="/change-password" className="btn btn-primary">
          <KeyRound size={16} />
          <span>Change Password</span>
        </Link>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-top">
            <h2>Account Information</h2>
            <User size={20} color="#2563eb" />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <tbody>
                <tr>
                  <th>Roll Number</th>
                  <td>
                    <strong>{student.roll_no}</strong>
                  </td>
                </tr>
                <tr>
                  <th>Full Name</th>
                  <td>{student.name}</td>
                </tr>
                <tr>
                  <th>Email</th>
                  <td>{student.email || '—'}</td>
                </tr>
                <tr>
                  <th>Department</th>
                  <td>{student.department || '—'}</td>
                </tr>
                <tr>
                  <th>Class / Year</th>
                  <td>{student.year || '—'}</td>
                </tr>
                <tr>
                  <th>Shift</th>
                  <td>
                    <span className="badge badge-shift">Shift {student.shift}</span>
                  </td>
                </tr>
                <tr>
                  <th>Account Status</th>
                  <td>
                    <span className={`badge ${student.is_active ? 'badge-open' : 'badge-closed'}`}>
                      {student.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-top">
            <h2>Voting Participation</h2>
            <ShieldCheck size={20} color="#059669" />
          </div>
          <p className="small-meta mb-2">
            Only election participation timestamps (rounded to the minute) are recorded. Your
            candidate choice is never stored with your identity.
          </p>

          {participations.length > 0 ? (
            <div className="form-stack">
              {participations.map((item, idx) => (
                <div
                  key={`${item.election_id}_${idx}`}
                  style={{
                    padding: '0.85rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-muted)',
                  }}
                >
                  <div className="flex-row justify-between">
                    <strong>{item.election_title}</strong>
                    <span className="badge badge-voted">
                      <CheckCircle2 size={13} />
                      Voted
                    </span>
                  </div>
                  <div className="small-meta mt-1">
                    Recorded at: {formatIST(item.voted_at)} (IST)
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">You have not cast a vote in any active election yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}

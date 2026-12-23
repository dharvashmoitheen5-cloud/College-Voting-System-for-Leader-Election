import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { getErrorMessage } from '../../services/api';

export default function ChangePasswordPage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      updateUser(data.user);
      toast.success(data.message || 'Password updated successfully.');
      navigate(data.user?.role === 'admin' ? '/admin' : '/student/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-wrapper">
      <div className="card auth-card">
        <div className="text-center mb-2">
          <div
            style={{
              display: 'inline-flex',
              padding: '0.8rem',
              borderRadius: '14px',
              background: '#eff6ff',
              color: '#2563eb',
              marginBottom: '0.6rem',
            }}
          >
            <KeyRound size={26} />
          </div>
          <h1>Change Password</h1>
          <p className="muted">
            {user?.must_change_password
              ? 'Your account requires a password update before accessing the portal.'
              : 'Choose a strong password (minimum 8 characters).'}
          </p>
        </div>

        {error && (
          <div className="alert alert-error mb-2" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-group">
            <label htmlFor="current_password">Current Password</label>
            <input
              id="current_password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="new_password">New Password</label>
            <input
              id="new_password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirm_password">Confirm New Password</label>
            <input
              id="confirm_password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            <ShieldCheck size={17} />
            <span>{submitting ? 'Updating...' : 'Update Password'}</span>
          </button>
        </form>
      </div>
    </section>
  );
}

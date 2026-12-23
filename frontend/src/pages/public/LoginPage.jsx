import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, KeyRound, Lock, LogIn } from 'lucide-react';
import collegeLogo from '../../assets/logo/college-logo.png';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/api';

export default function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [rollNo, setRollNo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.must_change_password) {
        navigate('/change-password', { replace: true });
      } else {
        navigate(user.role === 'admin' ? '/admin' : '/student/dashboard', { replace: true });
      }
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!rollNo.trim() || !password) {
      setError('Roll number / Admin ID and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await login(rollNo.trim(), password);
      toast.success(data.message || 'Login successful.');
      if (data.must_change_password) {
        toast.info('Please change your initial password before continuing.');
        navigate('/change-password', { replace: true });
        return;
      }
      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else {
        navigate(data.user.role === 'admin' ? '/admin' : '/student/dashboard', { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid roll number or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-wrapper">
      <div className="card auth-card">
        <div className="text-center mb-2">
          <img
            src={collegeLogo}
            alt="The New College Logo"
            width={68}
            height={72}
            style={{
              objectFit: 'contain',
              filter: 'drop-shadow(0 6px 14px rgba(15, 39, 68, 0.18))',
              marginBottom: '0.65rem',
            }}
          />
          <h1>Portal Login</h1>
          <p className="muted">
            Sign in with your college roll number (or administrator ID) and password.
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
            <label htmlFor="roll_no">Roll Number / Admin ID</label>
            <input
              id="roll_no"
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="e.g. 2413181033001 or ADMIN001"
              autoFocus
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            <LogIn size={17} />
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="alert alert-info mt-2" style={{ fontSize: '0.82rem' }}>
          <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Protected by 5-attempt / 10-minute account lockout. First-time users will be prompted
            to change their initial password.
          </span>
        </div>
      </div>
    </section>
  );
}

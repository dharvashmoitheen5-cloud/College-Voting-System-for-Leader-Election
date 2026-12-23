import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileSpreadsheet, Upload, AlertTriangle } from 'lucide-react';
import { studentService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function UploadStudentsPage() {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState(null);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      toast.warning('Please select a CSV file.');
      return;
    }
    setUploading(true);
    try {
      const res = await studentService.uploadCsv(file);
      setSummary(res.summary);
      toast.success(res.message || 'CSV processed.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to process CSV file.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Bulk Student CSV Upload</h1>
          <p className="muted">
            Import multiple student accounts at once with duplicate roll-number protection.
          </p>
        </div>
        <Link to="/admin/students" className="btn btn-secondary">
          <ArrowLeft size={16} />
          <span>Back to Students</span>
        </Link>
      </div>

      <section className="card">
        <div className="card-top">
          <h2>Upload Student Roster (.csv)</h2>
          <FileSpreadsheet size={20} color="#2563eb" />
        </div>
        <p className="mb-2">
          Upload a UTF-8 CSV file containing exact headers:{' '}
          <code>roll_no,name,email,department,year,password</code> (optional <code>shift</code>{' '}
          column defaults to <code>1</code>).
        </p>

        <form onSubmit={handleUpload} className="form-stack" style={{ maxWidth: '520px' }}>
          <div className="form-group">
            <label htmlFor="csv_file">Select CSV File</label>
            <input
              id="csv_file"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={uploading}>
              <Upload size={16} />
              <span>{uploading ? 'Importing Students...' : 'Upload & Import CSV'}</span>
            </button>
          </div>
        </form>
      </section>

      {summary && (
        <section className="card">
          <h2>Import Summary Report</h2>
          <div className="stats-grid mt-1">
            <div className="card stat-card accent-emerald">
              <div className="stat-icon">
                <CheckCircle2 size={22} />
              </div>
              <div>
                <span className="stat-label">Created</span>
                <strong className="stat-value">{summary.created}</strong>
              </div>
            </div>
            <div className="card stat-card accent-amber">
              <div className="stat-icon">
                <AlertTriangle size={22} />
              </div>
              <div>
                <span className="stat-label">Skipped Duplicates</span>
                <strong className="stat-value">{summary.skipped}</strong>
              </div>
            </div>
            <div className="card stat-card">
              <div className="stat-icon">
                <AlertTriangle size={22} />
              </div>
              <div>
                <span className="stat-label">Validation Errors</span>
                <strong className="stat-value">{summary.errors?.length || 0}</strong>
              </div>
            </div>
          </div>

          {summary.errors?.length > 0 && (
            <div className="alert alert-error mt-2" style={{ flexDirection: 'column' }}>
              <strong>Row Validation Errors:</strong>
              <ul style={{ margin: '0.35rem 0 0 1.2rem', padding: 0 }}>
                {summary.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

import React from 'react';
import { ShieldCheck, Lock, Clock, CheckCircle2 } from 'lucide-react';

export default function AboutPage() {
  return (
    <section className="card">
      <h1>About This Project</h1>
      <p>
        <strong>College Voting System for Leader Election</strong> is a full-stack academic
        election management platform designed to conduct transparent, secret-ballot student leader
        elections across Shift 1 and Shift 2.
      </p>

      <div className="grid-2 mt-2">
        <div>
          <h2>Student &amp; Institution Details</h2>
          <div className="table-wrap">
            <table className="data-table">
              <tbody>
                <tr>
                  <th>Project Title</th>
                  <td>College Voting System for Leader Election</td>
                </tr>
                <tr>
                  <th>Student</th>
                  <td>DHARVESH MOITHEEN H</td>
                </tr>
                <tr>
                  <th>Register Number</th>
                  <td>2413181033005</td>
                </tr>
                <tr>
                  <th>Class</th>
                  <td>3BCA-A</td>
                </tr>
                <tr>
                  <th>Institution</th>
                  <td>
                    The New College (Autonomous), Chennai – 600 014, Department of Computer
                    Applications, affiliated to the University of Madras
                  </td>
                </tr>
                <tr>
                  <th>Academic Year</th>
                  <td>2026–2027</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2>Key Security &amp; Ballot Secrecy Features</h2>
          <div className="form-stack">
            <div className="alert alert-info">
              <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Separate <code>voter_status</code> and <code>votes</code> collections ensure no
                ballot can ever be traced back to a student.
              </span>
            </div>
            <div className="alert alert-info">
              <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Timestamps are rounded to the nearest minute (Asia/Kolkata IST) to prevent timing
                correlation attacks.
              </span>
            </div>
            <div className="alert alert-info">
              <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Role-based access control, CSRF protection, Werkzeug password hashing, and 5-attempt
                / 10-minute login lockout are enforced server-side.
              </span>
            </div>
            <div className="alert alert-success">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Academic demonstration prototype, not a certified system for legally binding
                elections.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

import React from 'react';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <strong>College Voting System for Leader Election</strong>
          <br />
          The New College (Autonomous), Chennai – 600 014, Department of Computer Applications,
          affiliated to the University of Madras
          <br />
          Academic Year: 2026–2027
        </div>
        <div>
          <strong>Developed by:</strong> DHARVESH MOITHEEN H
          <br />
          <strong>Register Number:</strong> 2413181033005 &bull; <strong>Class:</strong> 3BCA-A
          <br />
          <span className="footer-note">
            Academic demonstration prototype, not a certified system for legally binding elections.
          </span>
        </div>
      </div>
    </footer>
  );
}

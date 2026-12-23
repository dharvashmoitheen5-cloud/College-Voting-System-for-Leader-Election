import React from 'react';

export default function LoadingSpinner({ label = 'Loading...', fullPage = false }) {
  return (
    <div
      className="loading-center"
      style={fullPage ? { minHeight: '60vh' } : undefined}
      role="status"
      aria-live="polite"
    >
      <div className="spinner spinner-lg" />
      <span>{label}</span>
    </div>
  );
}

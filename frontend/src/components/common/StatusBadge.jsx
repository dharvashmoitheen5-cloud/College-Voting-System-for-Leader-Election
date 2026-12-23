import React from 'react';
import { STATUS_LABELS } from '../../utils/formatters';

export default function StatusBadge({ status, label }) {
  const key = (status || '').toLowerCase();
  const display = label || STATUS_LABELS[key] || status;
  return <span className={`badge badge-${key}`}>{display}</span>;
}

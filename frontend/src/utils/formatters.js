export const STATUS_LABELS = {
  draft: 'Draft',
  open: 'Voting Open',
  closed: 'Voting Closed',
  rechecking: 'Under Rechecking',
  published: 'Published',
};

export const SHIFT_LABELS = {
  shift_1: 'Shift 1 Only',
  shift_2: 'Shift 2 Only',
  both: 'Both Shifts',
};

export function formatIST(isoString, includeSeconds = false) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: true,
  }).format(date);
}

export function getPhotoUrl(photo) {
  if (!photo) return '';
  if (photo.startsWith('http://') || photo.startsWith('https://')) {
    return photo;
  }
  return `/uploads/${photo}`;
}

export function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

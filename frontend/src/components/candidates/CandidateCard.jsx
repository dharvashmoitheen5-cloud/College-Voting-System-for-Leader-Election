import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { getInitials, getPhotoUrl } from '../../utils/formatters';

export default function CandidateCard({
  candidate,
  postTitle,
  selected = false,
  onSelect,
  readOnly = false,
}) {
  const photoUrl = getPhotoUrl(candidate.photo);

  return (
    <div
      className={`candidate-card ${selected ? 'selected' : ''} ${readOnly ? 'candidate-card-readonly' : ''}`}
      onClick={!readOnly && onSelect ? () => onSelect(candidate.id) : undefined}
      role={!readOnly ? 'radio' : undefined}
      aria-checked={!readOnly ? selected : undefined}
      tabIndex={!readOnly ? 0 : undefined}
      onKeyDown={
        !readOnly && onSelect
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(candidate.id);
              }
            }
          : undefined
      }
    >
      <div className="candidate-card-header">
        {photoUrl ? (
          <img src={photoUrl} alt={candidate.name} className="candidate-photo" />
        ) : (
          <div className="candidate-avatar" aria-hidden="true">
            {getInitials(candidate.name)}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="flex-row justify-between" style={{ alignItems: 'flex-start' }}>
            <strong style={{ fontSize: '1.02rem', color: 'var(--navy)' }}>
              {candidate.name}
            </strong>
            {selected && (
              <span className="badge badge-open">
                <CheckCircle2 size={13} />
                Selected
              </span>
            )}
          </div>
          {postTitle && (
            <div className="small-meta" style={{ fontWeight: 600, color: 'var(--royal)' }}>
              {postTitle}
            </div>
          )}
          <div className="small-meta">
            {candidate.department || 'Department'} &bull; {candidate.year || 'Class'}
          </div>
        </div>
      </div>

      <div className="manifesto-box">
        <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.2rem' }}>
          Manifesto
        </div>
        {candidate.manifesto || 'No manifesto provided.'}
      </div>
    </div>
  );
}

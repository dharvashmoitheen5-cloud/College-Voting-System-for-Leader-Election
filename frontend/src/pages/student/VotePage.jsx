import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Lock, ShieldCheck, Vote } from 'lucide-react';
import { votingService } from '../../services/electionService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useCountdown } from '../../hooks/useCountdown';
import CandidateCard from '../../components/candidates/CandidateCard';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function VotePage() {
  const { electionId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [ballot, setBallot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState({}); // { [postId]: candidateId }
  const [confirmState, setConfirmState] = useState(null); // { post, candidate }
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    votingService
      .getBallot(electionId)
      .then((res) => {
        if (active) setBallot(res);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Unable to load election ballot.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [electionId]);

  const countdown = useCountdown(ballot?.election?.end_time);

  const openConfirmModal = (post) => {
    const candidateId = selected[post.id];
    if (!candidateId) {
      toast.warning(`Please select a candidate for ${post.title} before voting.`);
      return;
    }
    const candidate = post.candidates.find((c) => c.id === candidateId);
    if (!candidate) return;
    setConfirmState({ post, candidate });
  };

  const handleConfirmVote = async () => {
    if (!confirmState) return;
    setSubmitting(true);
    try {
      const res = await votingService.submitVote(confirmState.post.id, confirmState.candidate.id);
      toast.success(res.message || 'Your vote has been recorded.');
      setConfirmState(null);
      navigate('/student/vote/success', {
        replace: true,
        state: {
          electionTitle: ballot?.election?.title,
          postTitle: confirmState.post.title,
        },
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit vote.'));
      setConfirmState(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner fullPage label="Loading official secret ballot..." />;

  if (error) {
    return (
      <div className="card">
        <div className="alert alert-error mb-2">{error}</div>
        <Link to="/student/dashboard" className="btn btn-secondary">
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    );
  }

  const { election, has_voted_in_election: hasVoted, posts } = ballot;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="badge-group mb-1">
            <span className="badge badge-shift">Shift {election.shift}</span>
            {countdown.label && (
              <span className="countdown-pill">
                <Clock size={13} />
                <span>{countdown.label}</span>
              </span>
            )}
          </div>
          <h1>{election.title}</h1>
          <p className="muted">{election.description}</p>
        </div>
        <Link to="/student/dashboard" className="btn btn-secondary">
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </Link>
      </div>

      <div className="alert alert-info mb-2">
        <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Secret Ballot Guarantee:</strong> Your student identity is only checked to
          prevent duplicate voting. Your candidate selection is stored anonymously and cannot be
          changed after submission.
        </span>
      </div>

      {hasVoted ? (
        <div className="card text-center" style={{ padding: '2.5rem' }}>
          <CheckCircle2 size={44} color="#059669" style={{ marginBottom: '0.75rem' }} />
          <h2>Ballot Already Cast</h2>
          <p className="muted" style={{ maxWidth: '50ch', margin: '0.4rem auto 1.2rem' }}>
            You have already cast your vote in this election. Only one vote per student per election
            is permitted.
          </p>
          <Link to="/student/dashboard" className="btn btn-primary">
            Return to Dashboard
          </Link>
        </div>
      ) : (
        posts.map((post) => (
          <section key={post.id} className="card">
            <div className="card-top">
              <div>
                <h2>{post.title}</h2>
                <p className="small-meta">Select one candidate card below to vote for {post.title}</p>
              </div>
              {post.already_voted && (
                <span className="badge badge-voted">
                  <CheckCircle2 size={13} />
                  Voted
                </span>
              )}
            </div>

            {post.already_voted ? (
              <div className="alert alert-info">
                You have already cast your secret ballot for {post.title}.
              </div>
            ) : post.candidates.length === 0 ? (
              <p className="muted">No active candidates are contesting for this position.</p>
            ) : (
              <>
                <div className="candidate-grid" role="radiogroup" aria-label={post.title}>
                  {post.candidates.map((candidate) => (
                    <CandidateCard
                      key={candidate.id}
                      candidate={candidate}
                      postTitle={post.title}
                      selected={selected[post.id] === candidate.id}
                      onSelect={(candId) =>
                        setSelected((prev) => ({ ...prev, [post.id]: candId }))
                      }
                    />
                  ))}
                </div>

                <div className="mt-2 flex-row justify-between" style={{ paddingTop: '0.9rem', borderTop: '1px solid var(--border)' }}>
                  <span className="small-meta">
                    {selected[post.id]
                      ? `Selected: ${
                          post.candidates.find((c) => c.id === selected[post.id])?.name || ''
                        }`
                      : 'No candidate selected yet'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!selected[post.id]}
                    onClick={() => openConfirmModal(post)}
                  >
                    <Vote size={16} />
                    <span>Cast Vote for {post.title}</span>
                  </button>
                </div>
              </>
            )}
          </section>
        ))
      )}

      <Modal
        isOpen={Boolean(confirmState)}
        onClose={() => !submitting && setConfirmState(null)}
        title="Confirm Your Secret Ballot"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={() => setConfirmState(null)}
            >
              Cancel &amp; Review
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting}
              onClick={handleConfirmVote}
            >
              <ShieldCheck size={16} />
              <span>{submitting ? 'Submitting Ballot...' : 'Confirm & Submit Vote'}</span>
            </button>
          </>
        }
      >
        {confirmState && (
          <div className="form-stack">
            <p>
              You are about to cast your final secret-ballot vote for{' '}
              <strong>{confirmState.post.title}</strong>:
            </p>
            <CandidateCard candidate={confirmState.candidate} postTitle={confirmState.post.title} readOnly />
            <div className="alert alert-warning">
              Once submitted, your vote cannot be modified or undone, and you cannot vote again in
              this election.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

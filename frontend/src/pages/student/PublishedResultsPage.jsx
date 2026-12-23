import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Download, Printer } from 'lucide-react';
import { resultsService } from '../../services/electionService';
import { getErrorMessage } from '../../services/api';
import { getInitials, getPhotoUrl } from '../../utils/formatters';
import {
  PostVotesBarChart,
  TurnoutDoughnutChart,
  PositionTotalsChart,
} from '../../components/results/ResultsCharts';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function PublishedResultsPage() {
  const { electionId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    resultsService
      .getStudentResults(electionId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Results are not available yet.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [electionId]);

  if (loading) return <LoadingSpinner fullPage label="Loading official election results..." />;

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

  const { election, total_students, unique_voters, turnout_pct, posts } = data;

  return (
    <div>
      <div className="print-only-header">
        <h1>The New College (Autonomous), Chennai – 600 014</h1>
        <p>
          {election.title} (Shift {election.shift}) &ndash; Official Published Results &bull; Turnout:{' '}
          {unique_voters} / {total_students} ({turnout_pct}%)
        </p>
      </div>

      <div className="page-header no-print">
        <div>
          <span className="badge badge-published mb-1">Official Published Results</span>
          <h1>{election.title}</h1>
          <p className="muted">
            Shift {election.shift} &bull; Round {election.voting_round} &bull; Turnout:{' '}
            <strong>
              {unique_voters} / {total_students} ({turnout_pct}%)
            </strong>
          </p>
        </div>
        <div className="hero-actions">
          <a href={resultsService.getStudentCsvUrl(election.id)} className="btn btn-secondary">
            <Download size={16} />
            <span>Download CSV</span>
          </a>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print / Save PDF</span>
          </button>
          <Link to="/student/dashboard" className="btn btn-primary">
            <ArrowLeft size={16} />
            <span>Dashboard</span>
          </Link>
        </div>
      </div>

      <section className="grid-2 no-print">
        <div className="card">
          <h3>Voter Turnout ({turnout_pct}%)</h3>
          <p className="small-meta">
            {unique_voters} of {total_students} active students participated
          </p>
          <TurnoutDoughnutChart uniqueVoters={unique_voters} totalStudents={total_students} />
        </div>
        <div className="card">
          <h3>Position-wise Participation</h3>
          <p className="small-meta">Total ballots recorded per leadership position</p>
          <PositionTotalsChart posts={posts} />
        </div>
      </section>

      {posts.map((post) => (
        <section key={post.post_id} className="card">
          <div className="card-top">
            <div>
              <h2>{post.post_title}</h2>
              <p className="small-meta">Total Votes Cast: {post.total_votes}</p>
            </div>
            <span className="badge badge-published">
              <Award size={14} />
              <span>{post.outcome}</span>
            </span>
          </div>

          <div className="grid-2">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Department</th>
                    <th>Votes</th>
                    <th>Share</th>
                  </tr>
                </thead>
                <tbody>
                  {post.candidates.map((c) => {
                    const photoUrl = getPhotoUrl(c.photo);
                    return (
                      <tr key={c.candidate_id} className={c.is_winner ? 'winner-row' : ''}>
                        <td>
                          <div className="result-candidate-cell">
                            {photoUrl ? (
                              <img
                                src={photoUrl}
                                alt={c.name}
                                className="result-candidate-photo"
                              />
                            ) : (
                              <div className="result-candidate-avatar" aria-hidden="true">
                                {getInitials(c.name)}
                              </div>
                            )}
                            <div>
                              <strong>{c.name}</strong>
                              {c.is_winner && (
                                <span className="badge badge-voted" style={{ marginLeft: '0.45rem' }}>
                                  {post.is_tie ? 'Tie' : 'Winner'}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          {c.department} ({c.year})
                        </td>
                        <td>
                          <strong>{c.votes}</strong>
                        </td>
                        <td>{c.percentage}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="no-print">
              <PostVotesBarChart postTitle={post.post_title} candidates={post.candidates} />
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

function ChartCanvas({ type, data, options, height = 280 }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvasRef.current, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        ...options,
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [type, data, options]);

  return (
    <div className="chart-box" style={{ height }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

const PALETTE = ['#2563eb', '#059669', '#7c3aed', '#d97706', '#0284c7', '#db2777'];

export function PostVotesBarChart({ postTitle, candidates }) {
  const data = {
    labels: candidates.map((c) => c.name),
    datasets: [
      {
        label: `${postTitle} Votes`,
        data: candidates.map((c) => c.votes),
        backgroundColor: candidates.map((c, idx) =>
          c.is_winner ? '#059669' : PALETTE[idx % PALETTE.length]
        ),
        borderRadius: 8,
        maxBarThickness: 48,
      },
    ],
  };

  const options = {
    plugins: {
      legend: { display: false },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { precision: 0 },
        grid: { color: 'rgba(203, 213, 225, 0.4)' },
      },
      x: {
        grid: { display: false },
      },
    },
  };

  return <ChartCanvas type="bar" data={data} options={options} height={260} />;
}

export function TurnoutDoughnutChart({ uniqueVoters, totalStudents }) {
  const notVoted = Math.max(0, (totalStudents || 0) - (uniqueVoters || 0));
  const data = {
    labels: ['Voted', 'Not Yet Voted'],
    datasets: [
      {
        data: [uniqueVoters || 0, notVoted],
        backgroundColor: ['#2563eb', '#e2e8f0'],
        borderColor: ['#1d4ed8', '#cbd5e1'],
        borderWidth: 1,
      },
    ],
  };

  const options = {
    cutout: '66%',
    plugins: {
      legend: { position: 'bottom' },
    },
  };

  return <ChartCanvas type="doughnut" data={data} options={options} height={240} />;
}

export function ShiftComparisonChart({ shiftStats }) {
  const s1 = shiftStats?.shift_1 || { students: 0, voted: 0 };
  const s2 = shiftStats?.shift_2 || { students: 0, voted: 0 };

  const data = {
    labels: ['Shift 1', 'Shift 2'],
    datasets: [
      {
        label: 'Active Students',
        data: [s1.students ?? s1.total_students ?? 0, s2.students ?? s2.total_students ?? 0],
        backgroundColor: '#93c5fd',
        borderRadius: 8,
      },
      {
        label: 'Students Voted',
        data: [s1.voted ?? s1.voted_students ?? 0, s2.voted ?? s2.voted_students ?? 0],
        backgroundColor: '#2563eb',
        borderRadius: 8,
      },
    ],
  };

  const options = {
    plugins: {
      legend: { position: 'bottom' },
    },
    scales: {
      y: { beginAtZero: true, ticks: { precision: 0 } },
    },
  };

  return <ChartCanvas type="bar" data={data} options={options} height={240} />;
}

export function PositionTotalsChart({ posts }) {
  const data = {
    labels: posts.map((p) => p.post_title),
    datasets: [
      {
        label: 'Votes Cast',
        data: posts.map((p) => p.total_votes),
        backgroundColor: '#1d4ed8',
        borderRadius: 8,
      },
    ],
  };

  const options = {
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, ticks: { precision: 0 } },
    },
  };

  return <ChartCanvas type="bar" data={data} options={options} height={240} />;
}

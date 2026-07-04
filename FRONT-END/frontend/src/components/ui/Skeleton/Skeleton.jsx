import React from 'react';

/* ── Base Skeleton ─────────────────────────────────────────── */
export const Skeleton = ({ width = '100%', height = '16px', borderRadius = '6px', style = {} }) => (
  <div style={{
    width, height, borderRadius,
    background: 'linear-gradient(90deg, var(--gray-100) 25%, var(--gray-50) 50%, var(--gray-100) 75%)',
    backgroundSize: '200% 100%',
    animation: 'skeletonShimmer 1.4s ease infinite',
    ...style,
  }} />
);

/* ── Table Row ─────────────────────────────────────────────── */
export const SkeletonTableRow = ({ columns = 5 }) => (
  <tr>
    {Array(columns).fill(0).map((_, i) => (
      <td key={i} style={{ padding: '12px 16px' }}>
        <Skeleton height="14px" width={i === 0 ? '60%' : `${55 + (i * 7) % 30}%`} />
      </td>
    ))}
  </tr>
);

/* ── Agent Card ────────────────────────────────────────────── */
export const SkeletonCard = () => (
  <div style={{
    background: 'var(--surface)',
    borderRadius: 16,
    padding: 20,
    border: '1px solid var(--border)',
    display: 'flex',
    gap: 16,
    alignItems: 'flex-start',
  }}>
    <Skeleton width="48px" height="48px" borderRadius="50%" />
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Skeleton height="14px" width="60%" />
      <Skeleton height="12px" width="40%" />
      <Skeleton height="12px" width="80%" />
    </div>
  </div>
);

/* ── KPI Stat Card ─────────────────────────────────────────── */
export const SkeletonStatCard = () => (
  <div style={{
    background: 'var(--surface)',
    borderRadius: 16,
    padding: 24,
    border: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  }}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <Skeleton height="12px" width="40%" />
      <Skeleton width="36px" height="36px" borderRadius="10px" />
    </div>
    <Skeleton height="32px" width="55%" borderRadius="8px" />
    <Skeleton height="10px" width="70%" />
  </div>
);

/* ── Kanban Card ───────────────────────────────────────────── */
export const SkeletonKanbanCard = () => (
  <div style={{
    background: 'var(--surface)',
    borderRadius: 12,
    padding: 16,
    border: '1px solid var(--border)',
    marginBottom: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  }}>
    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <Skeleton width="32px" height="32px" borderRadius="50%" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <Skeleton height="13px" width="55%" />
        <Skeleton height="11px" width="35%" />
      </div>
    </div>
    <Skeleton height="40px" borderRadius="10px" />
    <div style={{ display: 'flex', gap: 8 }}>
      <Skeleton height="10px" width="30%" />
      <Skeleton height="10px" width="40%" />
    </div>
  </div>
);

/* ── Matching Result Row ───────────────────────────────────── */
export const SkeletonMatchingRow = () => (
  <div style={{
    background: 'var(--surface)',
    borderRadius: 12,
    padding: '14px 18px',
    border: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    marginBottom: 8,
  }}>
    <Skeleton width="40px" height="40px" borderRadius="50%" />
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Skeleton height="13px" width="40%" />
      <Skeleton height="11px" width="25%" />
    </div>
    <Skeleton height="24px" width="60px" borderRadius="20px" />
  </div>
);

/* ── CSS keyframe injected once ────────────────────────────── */
if (typeof document !== 'undefined' && !document.getElementById('skeleton-style')) {
  const style = document.createElement('style');
  style.id = 'skeleton-style';
  style.textContent = `
    @keyframes skeletonShimmer {
      0%   { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
  `;
  document.head.appendChild(style);
}

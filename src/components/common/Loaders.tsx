import type { FC } from 'react';

/**
 * PageLoader — shown while React.lazy() is loading a module.
 */
export const PageLoader: FC = () => {
  return (
    <div
      className="flex-1 flex flex-col items-center justify-center py-32 gap-4 animate-fade-in"
      role="status"
      aria-label="Yükleniyor"
    >
      <div className="spinner" />
      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
        Araç yükleniyor…
      </p>
    </div>
  );
};

/**
 * SkeletonCard — dashboard skeleton while data loads.
 */
export const SkeletonCard: FC = () => (
  <div className="rounded-2xl p-5 flex flex-col gap-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)' }}>
    <div className="skeleton w-11 h-11 rounded-xl" />
    <div className="flex flex-col gap-2">
      <div className="skeleton h-3.5 w-2/3 rounded" />
      <div className="skeleton h-3 w-full rounded" />
      <div className="skeleton h-3 w-4/5 rounded" />
    </div>
    <div className="skeleton h-5 w-20 rounded-full mt-auto" />
  </div>
);

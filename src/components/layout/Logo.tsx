import type { FC } from 'react';

/** Çakı işareti: public/favicon.svg ile aynı çizim. */
export const Logo: FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7 18 21.5 3.5c3 2.2 3.4 6 1 8.5L13 21z" fill="#9a9a95" />
    <rect x="2" y="16" width="28" height="11" rx="5.5" fill="var(--enamel)" />
    <circle cx="8" cy="21.5" r="1.75" fill="#fff" />
  </svg>
);

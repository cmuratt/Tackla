import type { FC } from 'react';

/** PageLoader: React.lazy() modülü yüklerken gösterilir. */
export const PageLoader: FC = () => (
  <div className="flex flex-1 items-center justify-center gap-3 py-32 text-muted" role="status">
    <div className="spinner" />
    Araç yükleniyor…
  </div>
);

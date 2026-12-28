import type { FC } from 'react';
import { t } from '../../i18n';

export const Footer: FC = () => (
  <footer className="page mt-auto flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 py-8 text-sm text-muted">
    <p>{t('Bütün araçlar tarayıcınızda çalışır. Dosyalarınız hiçbir sunucuya gönderilmez.')}</p>
    <p className="ml-auto text-right">
      {t('Yapımcı:')}{' '}
      <a
        href="https://github.com/cmuratt"
        target="_blank"
        rel="noopener noreferrer"
        lang="tr"
        className="font-semibold text-ink underline-offset-4 hover:underline"
      >
        Murat Can IŞIK
      </a>
    </p>
  </footer>
);

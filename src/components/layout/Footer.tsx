import type { FC } from 'react';
import { t } from '../../i18n';

export const Footer: FC = () => (
  <footer className="page mt-auto py-8 text-sm text-muted">
    {t('Bütün araçlar tarayıcınızda çalışır. Dosyalarınız hiçbir sunucuya gönderilmez.')}
  </footer>
);

import { Link } from 'react-router-dom';
import { t } from '../i18n';

export default function NotFound() {
  return (
    <main className="page flex-1 py-20">
      <h1 className="display text-3xl">{t('Sayfa bulunamadı')}</h1>
      <p className="mt-1 mb-6 text-muted">{t('Bu adreste bir araç yok. Taşınmış veya hiç eklenmemiş olabilir.')}</p>
      <Link to="/" className="btn-accent text-sm">
        {t('Tüm araçlara dön')}
      </Link>
    </main>
  );
}

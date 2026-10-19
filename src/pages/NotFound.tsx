import { Link } from 'react-router-dom';
import { Home, Frown } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-24 text-center animate-fade-in">
      <div
        className="w-20 h-20 rounded-3xl flex items-center justify-center mb-6"
        style={{
          background: 'rgba(139,92,246,0.1)',
          border: '1px solid rgba(139,92,246,0.25)',
        }}
      >
        <Frown size={36} style={{ color: '#8b5cf6' }} />
      </div>

      <h1 className="text-6xl font-black gradient-text mb-3">404</h1>
      <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
        Sayfa Bulunamadı
      </h2>
      <p className="text-sm max-w-sm mb-8" style={{ color: 'var(--text-secondary)' }}>
        Aradığınız sayfa mevcut değil veya taşınmış olabilir.
      </p>

      <Link
        to="/"
        className="btn-accent"
      >
        <Home size={16} />
        Ana Sayfaya Dön
      </Link>
    </main>
  );
}

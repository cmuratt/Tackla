import { useState, type FC } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Zap, ExternalLink, Menu, X } from 'lucide-react';

export const Header: FC = () => {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 w-full"
      style={{
        background: 'rgba(10, 10, 15, 0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2 group"
          aria-label="Ana sayfa"
        >
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
              boxShadow: '0 0 12px rgba(139, 92, 246, 0.4)',
            }}
          >
            <Zap size={14} color="white" />
          </div>
          <span className="font-bold text-base tracking-tight gradient-text">
            ToolKit
          </span>
          <span
            className="text-xs px-1.5 py-0.5 rounded"
            style={{
              background: 'var(--bg-card)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Beta
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden sm:flex items-center gap-1" aria-label="Ana navigasyon">
          {[
            { to: '/', label: 'Dashboard' },
          ].map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === to
                  ? 'text-violet-300 bg-violet-900/30'
                  : 'hover:bg-white/5'
              }`}
              style={{
                color:
                  location.pathname === to ? undefined : 'var(--text-secondary)',
              }}
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost p-2 rounded-lg hidden sm:flex"
            aria-label="GitHub"
          >
            <ExternalLink size={16} />
          </a>

          {/* Mobile menu toggle */}
          <button
            className="btn-ghost p-2 rounded-lg sm:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menüyü aç/kapat"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          className="sm:hidden px-4 pb-4 pt-2 flex flex-col gap-1 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Link
            to="/"
            className="px-3 py-2 rounded-lg text-sm font-medium"
            style={{ color: 'var(--text-secondary)' }}
            onClick={() => setMenuOpen(false)}
          >
            Dashboard
          </Link>
        </div>
      )}
    </header>
  );
};

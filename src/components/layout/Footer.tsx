import type { FC } from 'react';
import { Zap, Shield, Globe } from 'lucide-react';

export const Footer: FC = () => {
  return (
    <footer
      className="mt-auto py-8"
      style={{
        borderTop: '1px solid var(--border-subtle)',
        background: 'var(--bg-secondary)',
      }}
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
              }}
            >
              <Zap size={12} color="white" />
            </div>
            <span
              className="text-sm font-semibold gradient-text"
            >
              ToolKit
            </span>
          </div>

          {/* Features */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            {[
              { icon: Shield, text: 'Sunucu Yok' },
              { icon: Globe, text: '%100 Tarayıcıda' },
              { icon: Zap, text: 'Ücretsiz & Açık' },
            ].map(({ icon: Icon, text }) => (
              <div
                key={text}
                className="flex items-center gap-1.5 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <Icon size={12} style={{ color: 'var(--accent-primary)' }} />
                {text}
              </div>
            ))}
          </div>

          {/* Copyright */}
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            © {new Date().getFullYear()} ToolKit. Tüm haklar saklıdır.
          </p>
        </div>
      </div>
    </footer>
  );
};

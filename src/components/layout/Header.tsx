import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export const Header: FC = () => (
  <header className="page flex h-16 items-center justify-between">
    <Link to="/" className="flex items-center gap-2.5" aria-label="Tackla ana sayfa">
      <Logo size={30} />
      <span className="display text-xl">Tackla</span>
    </Link>
    <a
      href="https://github.com/cmuratt/Tackla"
      target="_blank"
      rel="noopener noreferrer"
      className="text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
    >
      GitHub
    </a>
  </header>
);

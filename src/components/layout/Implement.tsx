import { useId, type FC } from 'react';
import type { ToolCategory } from '../../types/tool';

interface ImplementProps {
  category: ToolCategory;
  className?: string;
}

/**
 * Çakının parçaları: her kategori bir çelik uç.
 * Işık soldan gelir; alt kenar (y=240) sapın içine girer.
 */
export const Implement: FC<ImplementProps> = ({ category, className }) => {
  const id = useId();
  const steel = `url(#${id}-steel)`;
  const shade = `url(#${id}-shade)`;

  return (
    <svg viewBox="0 0 120 240" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-steel`} x1="0" x2="1">
          <stop offset="0" stopColor="#f7f9fa" />
          <stop offset="0.45" stopColor="#d3d9dd" />
          <stop offset="1" stopColor="#a3adb4" />
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="0" x2="1">
          <stop offset="0" stopColor="#aab4bb" />
          <stop offset="1" stopColor="#7f8b94" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef8fb" />
          <stop offset="1" stopColor="#a9ccd8" />
        </linearGradient>
      </defs>

      {category === 'text' && (
        <>
          <path d="M30 240V96C30 58 54 22 90 4v236z" fill={steel} />
          <path d="M30 240V96C30 58 54 22 90 4 62 30 46 62 46 98v142z" fill="#fff" opacity="0.75" />
          <path d="M80 10 90 4v236H80z" fill={shade} />
          <path d="M62 84c0-6 12-6 12 0v30c0 6-12 6-12 0z" fill="#7f8b94" />
          <path d="M65 86c0-3 9-3 9 0v27c0 4-9 4-9 0z" fill="#c4ccd1" />
        </>
      )}

      {category === 'daily' && (
        <>
          <path
            d="M30 240V52c0-18 10-30 28-30h32v20H76c-9 0-14 6-14 14s6 15 15 15c6 0 9-3 13-7v176z"
            fill={steel}
          />
          <path d="M30 240V52c0-18 10-30 28-30h6C48 24 42 36 42 54v186z" fill="#fff" opacity="0.7" />
          <path d="M82 70c3-1 5-3 8-6v176h-8z" fill={shade} />
          <path d="M58 22h32v7H54z" fill="#8d99a1" />
          <path d="M56 128c0-6 12-6 12 0v34c0 6-12 6-12 0z" fill="#7f8b94" />
          <path d="M59 130c0-3 9-3 9 0v31c0 4-9 4-9 0z" fill="#c4ccd1" />
        </>
      )}

      {category === 'pdf' && (
        <>
          <path d="M84 240 52 150 28 18c-2-9 4-10 8-3l36 128 24 97z" fill={shade} />
          <path d="M36 240l32-90 24-132c2-9-4-10-8-3L48 143 24 240z" fill={steel} />
          <path d="M84 15c4-7 10-6 8 3L68 150l-8-5z" fill="#fff" opacity="0.55" />
          <circle cx="60" cy="149" r="11" fill="#e9edef" stroke="#7f8b94" strokeWidth="2" />
          <path d="m53 153 14-8" stroke="#6b767e" strokeWidth="3" />
        </>
      )}

      {category === 'image' && (
        <>
          <path d="M44 112h32v128H44z" fill={steel} />
          <path d="M44 112h8v128h-8z" fill="#fff" opacity="0.7" />
          <circle cx="60" cy="64" r="54" fill={steel} />
          <circle cx="60" cy="64" r="54" fill="none" stroke="#8d99a1" strokeWidth="1.5" />
          <circle cx="60" cy="64" r="41" fill={`url(#${id}-glass)`} stroke="#7f8b94" strokeWidth="3" />
          <path d="M31 62a30 30 0 0 1 24-28" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        </>
      )}

      {category === 'media' && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M60 240v-54" stroke="#7f8b94" strokeWidth="22" />
          <path d="M58 240v-54" stroke="#dfe4e7" strokeWidth="15" />
          <path
            d="M60 184c0-14 30-14 30-28s-60-14-60-30 58-14 58-30-52-14-52-28 44-12 44-26S60 26 60 8"
            stroke="#7f8b94"
            strokeWidth="13"
          />
          <path
            d="M58 183c0-14 30-14 30-28s-60-14-60-30 58-14 58-30-52-14-52-28 44-12 44-26S59 25 59 8"
            stroke="#e3e8ea"
            strokeWidth="7"
          />
        </g>
      )}
    </svg>
  );
};

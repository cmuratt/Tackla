import { useState, useMemo } from 'react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';

/**
 * WordCounter — src/modules/text/word-counter/WordCounter.tsx
 *
 * Fully client-side. No external API calls. All processing is done
 * in the browser using standard JavaScript string operations.
 */

const tool = getToolById('word-counter')!;

interface Stats {
  chars: number;
  charsNoSpace: number;
  words: number;
  sentences: number;
  paragraphs: number;
  readingTime: string;
}

function computeStats(text: string): Stats {
  const chars = text.length;
  const charsNoSpace = text.replace(/\s/g, '').length;
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const sentences =
    text.trim() === ''
      ? 0
      : (text.match(/[^.!?]*[.!?]+/g) ?? []).length || (text.trim() ? 1 : 0);
  const paragraphs =
    text.trim() === ''
      ? 0
      : text.split(/\n{2,}/).filter((p) => p.trim().length > 0).length || (text.trim() ? 1 : 0);
  const minutes = words / 200; // avg 200 wpm
  const readingTime =
    minutes < 1
      ? `${Math.max(1, Math.ceil(minutes * 60))} saniye`
      : `${Math.ceil(minutes)} dakika`;

  return { chars, charsNoSpace, words, sentences, paragraphs, readingTime };
}

interface StatCardProps {
  label: string;
  value: string | number;
  accent?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, accent }) => (
  <div
    className="rounded-xl p-4 flex flex-col gap-1 text-center transition-all"
    style={{
      background: accent ? 'rgba(139, 92, 246, 0.12)' : 'var(--bg-card)',
      border: `1px solid ${accent ? 'rgba(139,92,246,0.35)' : 'var(--border-subtle)'}`,
    }}
  >
    <span
      className="text-2xl font-bold"
      style={{ color: accent ? '#c4b5fd' : 'var(--text-primary)' }}
    >
      {value}
    </span>
    <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
      {label}
    </span>
  </div>
);

export default function WordCounter() {
  const [text, setText] = useState('');

  const stats = useMemo(() => computeStats(text), [text]);

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* Textarea */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor="word-counter-input"
            className="text-sm font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            Metninizi buraya girin veya yapıştırın
          </label>
          <textarea
            id="word-counter-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Merhaba dünya! Bu araç metninizi anında analiz eder..."
            rows={10}
            className="input-base resize-y rounded-xl font-mono text-sm leading-relaxed"
            style={{ minHeight: '200px' }}
          />
          <div
            className="flex justify-end text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {text.length} karakter
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Kelime" value={stats.words} accent />
          <StatCard label="Karakter" value={stats.chars} />
          <StatCard label="Boşluksuz" value={stats.charsNoSpace} />
          <StatCard label="Cümle" value={stats.sentences} />
          <StatCard label="Paragraf" value={stats.paragraphs} />
          <StatCard label="Okuma Süresi" value={stats.readingTime} />
        </div>

        {/* Clear button */}
        {text.length > 0 && (
          <div className="flex justify-end">
            <button
              onClick={() => setText('')}
              className="btn-ghost text-sm"
            >
              Temizle
            </button>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}

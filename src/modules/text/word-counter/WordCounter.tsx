import { useState } from 'react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';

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

const ABBREVIATION = /(?:^|[\s("'])(?:\p{Lu}|\d+|Dr|Prof|Doç|Av|Sn|Uzm|Öğr|Gör|Yrd|vb|vs|vd|bkz|örn|yy|Mr|Mrs|Ms|St|No|Tel|Cad|Sok|Mah)\.$/iu;

/** Kısaltma ("Dr."), sıra sayısı ("3.") ve ondalık ("3.5") cümle bitirmez */
function countSentences(text: string): number {
  return text.split(/\n+/).reduce((sum, line) => {
    let count = 0;
    let start = 0;
    for (const match of line.matchAll(/[.!?…]+["'”’)\]]*(?=\s|$)/g)) {
      const end = match.index + match[0].length;
      if (match[0] === '.' && end < line.length && ABBREVIATION.test(line.slice(start, end))) continue;
      count++;
      start = end;
    }
    return sum + count + (/[\p{L}\p{N}]/u.test(line.slice(start)) ? 1 : 0);
  }, 0);
}

function computeStats(text: string): Stats {
  // Emoji tek karakter sayılır
  const chars = [...text].length;
  const charsNoSpace = [...text.replace(/\s/g, '')].length;
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const sentences =
    text.trim() === ''
      ? 0
      : countSentences(text);
  const paragraphs =
    text.trim() === ''
      ? 0
      : text.split(/\n+/).filter((p) => p.trim().length > 0).length || (text.trim() ? 1 : 0);
  const minutes = words / 200; // avg 200 wpm
  const readingTime =
    words === 0
      ? '-'
      : minutes < 1
      ? t('{0} saniye', Math.max(1, Math.ceil(minutes * 60)))
      : t('{0} dakika', Math.ceil(minutes));

  return { chars, charsNoSpace, words, sentences, paragraphs, readingTime };
}

export default function WordCounter() {
  const [text, setText] = useState('');

  const stats = computeStats(text);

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
            {t('Metninizi buraya girin veya yapıştırın')}
          </label>
          <textarea
            id="word-counter-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('Merhaba dünya! Bu araç metninizi anında analiz eder...')}
            rows={10}
            className="input-base resize-y rounded-lg font-mono text-sm leading-relaxed"
            style={{ minHeight: '200px' }}
          />
        </div>

        <dl className="grid grid-cols-2 surface gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: t('Kelime'), value: stats.words },
            { label: t('Karakter'), value: stats.chars },
            { label: t('Boşluksuz karakter'), value: stats.charsNoSpace },
            { label: t('Cümle'), value: stats.sentences },
            { label: t('Paragraf'), value: stats.paragraphs },
            { label: t('Okuma süresi'), value: stats.readingTime },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        {/* Clear button */}
        {text.length > 0 && (
          <div className="flex justify-end">
            <button
              onClick={() => setText('')}
              className="btn-ghost text-sm"
            >
              {t('Temizle')}
            </button>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}

import { diffLines, diffWordsWithSpace, createTwoFilesPatch } from 'diff';
import type { UnifiedDiffRow, SplitDiffRow, DiffStats, WordToken } from './types';
import { t } from '../../../i18n';

export const sampleOriginal = () => `// ${t('Tackla Kullanıcı Servisi')} v1.0
import { db } from './database';

export async function getUser(userId) {
  const user = await db.query('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) {
    throw new Error('User not found');
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: 'member',
  };
}

export function calculateDiscount(price) {
  return price * 0.9;
}
`;

export const sampleModified = () => `// ${t('Tackla Kullanıcı Servisi')} v2.0
import { db } from './database';
import { logger } from './logger';

export async function getUser(userId: string) {
  logger.info(\`Fetching user: \${userId}\`);
  const user = await db.query('SELECT * FROM users WHERE id = ? AND active = 1', [userId]);
  if (!user) {
    throw new Error('${t('Kullanıcı bulunamadı')}');
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || 'member',
    updatedAt: new Date(),
  };
}

export function calculateDiscount(price: number, isVip: boolean = false) {
  const rate = isVip ? 0.8 : 0.9;
  return price * rate;
}
`;

export function computeDiff(
  original: string,
  modified: string
): { unifiedRows: UnifiedDiffRow[]; splitRows: SplitDiffRow[]; stats: DiffStats } {
  // If both empty
  if (original === '' && modified === '') {
    return {
      unifiedRows: [],
      splitRows: [],
      stats: { added: 0, removed: 0, unchanged: 0, total: 0 },
    };
  }

  const lineChanges = diffLines(original, modified);

  const unifiedRows: UnifiedDiffRow[] = [];
  const splitRows: SplitDiffRow[] = [];
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  let oldLine = 1;
  let newLine = 1;

  for (let i = 0; i < lineChanges.length; i++) {
    const change = lineChanges[i];
    // Split lines without keeping trailing empty string if ends with newline
    const rawLines = change.value.replace(/\n$/, '').split('\n');

    if (!change.added && !change.removed) {
      // Unchanged lines
      for (const line of rawLines) {
        unchangedCount++;
        unifiedRows.push({
          type: 'unchanged',
          oldLineNumber: oldLine,
          newLineNumber: newLine,
          content: line,
        });
        splitRows.push({
          left: { lineNumber: oldLine, type: 'unchanged', content: line },
          right: { lineNumber: newLine, type: 'unchanged', content: line },
        });
        oldLine++;
        newLine++;
      }
    } else if (change.removed) {
      // Check if followed immediately by added lines (paired replacement)
      const nextChange = lineChanges[i + 1];
      if (nextChange && nextChange.added) {
        i++; // skip next since handled together
        const removedLines = rawLines;
        const addedLines = nextChange.value.replace(/\n$/, '').split('\n');

        const maxLen = Math.max(removedLines.length, addedLines.length);
        const minLen = Math.min(removedLines.length, addedLines.length);

        // Precompute word diff tokens for paired lines
        const pairsWordTokens: Array<{ remTokens: WordToken[]; addTokens: WordToken[] }> = [];
        for (let p = 0; p < minLen; p++) {
          const words = diffWordsWithSpace(removedLines[p], addedLines[p]);
          const remTokens: WordToken[] = words
            .filter((w) => !w.added)
            .map((w) => ({ text: w.value, highlight: !!w.removed }));
          const addTokens: WordToken[] = words
            .filter((w) => !w.removed)
            .map((w) => ({ text: w.value, highlight: !!w.added }));
          pairsWordTokens.push({ remTokens, addTokens });
        }

        // Unified view rows: first removed lines, then added lines
        for (let r = 0; r < removedLines.length; r++) {
          removedCount++;
          unifiedRows.push({
            type: 'removed',
            oldLineNumber: oldLine,
            newLineNumber: null,
            content: removedLines[r],
            wordTokens: r < minLen ? pairsWordTokens[r].remTokens : undefined,
          });
          oldLine++;
        }
        for (let a = 0; a < addedLines.length; a++) {
          addedCount++;
          unifiedRows.push({
            type: 'added',
            oldLineNumber: null,
            newLineNumber: newLine,
            content: addedLines[a],
            wordTokens: a < minLen ? pairsWordTokens[a].addTokens : undefined,
          });
          newLine++;
        }

        // Split view rows: side-by-side row pairing
        let leftLineCounter = oldLine - removedLines.length;
        let rightLineCounter = newLine - addedLines.length;

        for (let idx = 0; idx < maxLen; idx++) {
          const hasLeft = idx < removedLines.length;
          const hasRight = idx < addedLines.length;

          const leftSide = hasLeft
            ? {
                lineNumber: leftLineCounter++,
                type: 'removed' as const,
                content: removedLines[idx],
                wordTokens: idx < minLen ? pairsWordTokens[idx].remTokens : undefined,
              }
            : {
                lineNumber: null,
                type: 'empty' as const,
                content: '',
              };

          const rightSide = hasRight
            ? {
                lineNumber: rightLineCounter++,
                type: 'added' as const,
                content: addedLines[idx],
                wordTokens: idx < minLen ? pairsWordTokens[idx].addTokens : undefined,
              }
            : {
                lineNumber: null,
                type: 'empty' as const,
                content: '',
              };

          splitRows.push({ left: leftSide, right: rightSide });
        }
      } else {
        // Pure removal without immediate addition
        for (const line of rawLines) {
          removedCount++;
          unifiedRows.push({
            type: 'removed',
            oldLineNumber: oldLine,
            newLineNumber: null,
            content: line,
          });
          splitRows.push({
            left: { lineNumber: oldLine, type: 'removed', content: line },
            right: { lineNumber: null, type: 'empty', content: '' },
          });
          oldLine++;
        }
      }
    } else if (change.added) {
      // Pure addition
      for (const line of rawLines) {
        addedCount++;
        unifiedRows.push({
          type: 'added',
          oldLineNumber: null,
          newLineNumber: newLine,
          content: line,
        });
        splitRows.push({
          left: { lineNumber: null, type: 'empty', content: '' },
          right: { lineNumber: newLine, type: 'added', content: line },
        });
        newLine++;
      }
    }
  }

  return {
    unifiedRows,
    splitRows,
    stats: {
      added: addedCount,
      removed: removedCount,
      unchanged: unchangedCount,
      total: addedCount + removedCount + unchangedCount,
    },
  };
}

export function generatePatchReport(
  original: string,
  modified: string,
  stats: DiffStats
): string {
  const patch = createTwoFilesPatch(
    t('orijinal.txt'),
    t('degistirilmis.txt'),
    original,
    modified,
    'Orijinal Metin',
    t('Değiştirilmiş Metin')
  );

  const heading = t('=== TACKLA METİN FARKI RAPORU ===');
  const summary = t(
    'Eklenen: +{0} satır | Silinen: -{1} satır | Değişmeyen: {2} satır',
    stats.added,
    stats.removed,
    stats.unchanged
  );
  return `${heading}
${summary}

${patch}`;
}

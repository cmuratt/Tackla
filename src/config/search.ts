import type { Tool } from '../types/tool';
import { t } from '../i18n';
import { tools } from './tools';

/** "birlestir" ile "Birleştir" aynı sayılır: büyük harf, ı/i ve Türkçe işaretler yok sayılır */
const fold = (value: string) =>
  value
    .toLocaleLowerCase('tr')
    .replaceAll('ı', 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const tokens = (value: string) => fold(value).split(/[^a-z0-9]+/).filter(Boolean);

/** Aramada bir şey ayırt etmeyen sözcükler */
const FILLER = new Set(['yap', 'yapma', 'etme', 'et', 'ile', 've', 'bir', 'icin', 'nasil', 'to', 'the', 'a', 'how']);

const index = new Map(
  tools.map((tool) => [
    tool,
    {
      // Her iki dildeki adıyla da bulunabilsin
      title: () => tokens(`${tool.title} ${t(tool.title)}`),
      tags: () => tokens((tool.tags ?? []).join(' ')),
      description: () => tokens(`${tool.description} ${t(tool.description)}`),
    },
  ])
);

/** "fotoğrafı", "küçültme" gibi ekli yazımlar kökünden tanınır */
function sharesStem(word: string, token: string): boolean {
  let same = 0;
  while (same < token.length && word[same] === token[same]) same++;
  return same >= 4 && same >= word.length - 3 && same >= token.length - 3;
}

function wordScore(word: string, tool: Tool): number {
  const texts = index.get(tool);
  if (!texts) return 0;
  const [title, tags, description] = [texts.title(), texts.tags(), texts.description()];
  const starts = (token: string) => token.startsWith(word);
  if (title.some(starts)) return 6;
  if (tags.some(starts)) return 4;
  if (title.some((token) => sharesStem(word, token))) return 3;
  if (tags.some((token) => sharesStem(word, token))) return 2;
  return description.some((token) => starts(token) || sharesStem(word, token)) ? 1 : 0;
}

/** En uygun araç başta. Bütün sözcükleri karşılayan araç yoksa en çok sözcüğü karşılayanlar gelir. */
export function searchTools(query: string): Tool[] {
  const all = tokens(query);
  const meaningful = all.filter((word) => !FILLER.has(word));
  const words = meaningful.length > 0 ? meaningful : all;
  const scored = tools
    .map((tool) => {
      const scores = words.map((word) => wordScore(word, tool));
      return { tool, hits: scores.filter(Boolean).length, score: scores.reduce((sum, value) => sum + value, 0) };
    })
    .filter(({ hits }) => hits > 0);
  const most = Math.max(0, ...scored.map(({ hits }) => hits));
  return scored
    .filter(({ hits }) => hits === most)
    .sort((a, b) => b.score - a.score)
    .map(({ tool }) => tool);
}

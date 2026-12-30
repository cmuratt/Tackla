import { t } from '../../../i18n';

const TOKEN = /"(?:[^"\\\n]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}[\],:]/y;
const SPACE = /\s*/y;

function readAt(pattern: RegExp, text: string, index: number): string {
  pattern.lastIndex = index;
  return pattern.exec(text)?.[0] ?? '';
}

/**
 * Metni yeniden girintiler. Değerlere dokunmaz: 17 haneli bir numara veya "1.0"
 * JavaScript sayısına çevrilseydi sessizce değişirdi. Girdi geçerli JSON olmalıdır.
 */
export function indentJson(text: string, space: string): string {
  const parts: string[] = [];
  const gap = space ? ' ' : '';
  let depth = 0;
  const line = () => (space ? `\n${space.repeat(depth)}` : '');
  let previous = '';
  for (let index = readAt(SPACE, text, 0).length; index < text.length; ) {
    const token = readAt(TOKEN, text, index);
    if (!token) break;
    if (token === '}' || token === ']') {
      depth--;
      parts.push(previous === '{' || previous === '[' ? '' : line(), token);
    } else {
      if (previous === '{' || previous === '[' || previous === ',') parts.push(line());
      parts.push(token);
      if (token === '{' || token === '[') depth++;
      else if (token === ':') parts.push(gap);
    }
    previous = token;
    index += token.length;
    index += readAt(SPACE, text, index).length;
  }
  return parts.join('');
}

/** Bozuk JSON'da ilk hatanın yerini ve ne yapılması gerektiğini bulur. */
export function findJsonError(text: string): { index: number; message: string } | undefined {
  const stack: string[] = [];
  // Sırada ne beklendiği
  let state: 'value' | 'first' | 'key' | 'firstKey' | 'colon' | 'after' = 'value';
  let index = 0;
  const fail = (message: string) => ({ index, message });
  for (;;) {
    index += readAt(SPACE, text, index).length;
    const token = readAt(TOKEN, text, index);
    const char = text[index];
    if (index >= text.length) {
      if (state === 'after' && stack.length === 0) return undefined;
      return fail(stack.length ? t('Metin yarıda bitiyor, kapanmamış {0} var.', stack[stack.length - 1]) : t('Metin yarıda bitiyor.'));
    }
    if (!token) {
      if (char === "'" || char === '“' || char === '”') return fail(t('Yazılar düz çift tırnak (") içinde olmalı.'));
      if (char === '"') return fail(t('Kapanmamış tırnak var.'));
      if (char === '/' || char === '#') return fail(t('JSON içinde açıklama satırı kullanılamaz.'));
      if (/[\p{L}_$]/u.test(char)) {
        return fail(state === 'key' || state === 'firstKey' ? t('Anahtar adı çift tırnak içinde olmalı.') : t('Yazılar düz çift tırnak (") içinde olmalı.'));
      }
      return fail(t('Beklenmeyen karakter: {0}', char));
    }
    const closes = token === '}' || token === ']';
    if (state === 'after') {
      if (stack.length === 0) return fail(t('JSON bittikten sonra fazladan metin var.'));
      const open = stack[stack.length - 1];
      if (token === ',') state = open === '{' ? 'key' : 'value';
      else if (closes) {
        if ((open === '{') !== (token === '}')) return fail(t('{0} yanlış yerde kapanıyor.', token));
        stack.pop();
      } else return fail(t('Araya virgül konmalı.'));
    } else if (state === 'colon') {
      if (token !== ':') return fail(t('Anahtar adından sonra iki nokta (:) gelmeli.'));
      state = 'value';
    } else if ((state === 'firstKey' && token === '}') || (state === 'first' && token === ']')) {
      stack.pop();
      state = 'after';
    } else if (closes) return fail(text.slice(0, index).trimEnd().endsWith(',') ? t('Son öğeden sonra virgül olmamalı.') : t('Burada bir değer eksik.'));
    else if (state === 'key' || state === 'firstKey') {
      if (!token.startsWith('"')) return fail(t('Anahtar adı çift tırnak içinde olmalı.'));
      state = 'colon';
    } else if (token === '{' || token === '[') {
      stack.push(token);
      state = token === '{' ? 'firstKey' : 'first';
    } else if (token === ',' || token === ':') return fail(t('Burada bir değer eksik.'));
    else state = 'after';
    index += token.length;
  }
}

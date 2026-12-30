import type { IndentOption, JsonError, JsonStats } from './types';

import { findJsonError, indentJson } from './scan';
import { t } from '../../../i18n';

export const sampleJson = () => `{
  "project": "Tackla",
  "version": "1.3.0",
  "description": "${t('Gizlilik odaklı, tamamen istemci taraflı çalışan web araç seti.')}",
  "active": true,
  "stats": {
    "totalTools": 8,
    "clientOnly": true,
    "rating": 4.95,
    "lastAudit": null
  },
  "categories": [
    {
      "id": "text",
      "name": "${t('Metin Araçları')}",
      "tools": [
        "word-counter",
        "markdown-editor",
        "diff-checker",
        "json-formatter"
      ]
    },
    {
      "id": "daily",
      "name": "${t('Günlük Araçlar')}",
      "tools": [
        "age-calculator"
      ]
    }
  ],
  "features": [
    "${t('Sıfır Sunucu Maliyeti')}",
    "${t('Yerel Veri Güvenliği')}",
    "${t('Anlık Hız ve Çevrimdışı Çalışma')}"
  ]
}`;

export function parseJson(input: string): {
  valid: boolean;
  data: unknown;
  error: JsonError | null;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: false, data: null, error: null };
  }

  try {
    const data = JSON.parse(input);
    return { valid: true, data, error: null };
  } catch (err) {
    const error = err as Error;
    const found = findJsonError(input);
    if (found) {
      const lines = input.slice(0, found.index).split('\n');
      return {
        valid: false,
        data: null,
        error: { message: found.message, line: lines.length, column: lines[lines.length - 1].length + 1 },
      };
    }
    const msg = error.message;

    // Check for "line X column Y"
    const lineColMatch = msg.match(/line (\d+) column (\d+)/i);
    if (lineColMatch) {
      return {
        valid: false,
        data: null,
        error: {
          message: msg,
          line: parseInt(lineColMatch[1], 10),
          column: parseInt(lineColMatch[2], 10),
        },
      };
    }

    // Check for "at position X"
    const posMatch = msg.match(/at position (\d+)/i);
    if (posMatch) {
      const pos = parseInt(posMatch[1], 10);
      const prefix = input.slice(0, Math.min(pos, input.length));
      const lines = prefix.split('\n');
      return {
        valid: false,
        data: null,
        error: {
          message: msg,
          line: lines.length,
          column: lines[lines.length - 1].length + 1,
        },
      };
    }

    return {
      valid: false,
      data: null,
      error: {
        message: msg,
        line: null,
        column: null,
      },
    };
  }
}

export function formatJson(text: string, indent: IndentOption): string {
  return indentJson(text, { minify: '', 2: '  ', 4: '    ', tab: '\t' }[indent]);
}

export function computeJsonStats(rawText: string, data: unknown): JsonStats {
  const rawBytes = new Blob([rawText]).size;
  let keyCount = 0;
  let maxDepth = 0;

  function traverse(node: unknown, depth: number) {
    if (depth > maxDepth) maxDepth = depth;
    if (node && typeof node === 'object') {
      if (Array.isArray(node)) {
        for (const item of node) {
          traverse(item, depth + 1);
        }
      } else {
        const entries = Object.entries(node as Record<string, unknown>);
        keyCount += entries.length;
        for (const [, val] of entries) {
          traverse(val, depth + 1);
        }
      }
    }
  }

  let formattedBytes = rawBytes;
  let minifiedBytes = rawBytes;

  if (data !== null && data !== undefined) {
    traverse(data, 1);
    try {
      formattedBytes = new Blob([indentJson(rawText, '  ')]).size;
      minifiedBytes = new Blob([indentJson(rawText, '')]).size;
    } catch {
      // ignore
    }
  }

  return {
    rawBytes,
    formattedBytes,
    minifiedBytes,
    keyCount,
    maxDepth,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function syntaxHighlightJson(json: string): string {
  const escaped = escapeHtml(json);
  return escaped.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (match) => {
      let cls = 'text-warn';
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          cls = 'text-ink font-semibold';
        } else {
          cls = 'text-good';
        }
      } else if (/true|false/.test(match)) {
        cls = 'text-warn';
      } else if (/null/.test(match)) {
        cls = 'text-muted';
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

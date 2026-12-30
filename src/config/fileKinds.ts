import type { Tool } from '../types/tool';
import { getToolById } from './tools';

export type FileKind = 'pdf' | 'image' | 'video' | 'audio' | 'word' | 'excel' | 'powerpoint' | 'json' | 'other';

const EXTENSIONS: [FileKind, RegExp][] = [
  ['pdf', /\.pdf$/i],
  ['image', /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i],
  ['video', /\.(mp4|mov|webm|mkv|m4v)$/i],
  ['audio', /\.(mp3|wav|m4a|ogg|opus|flac|aac)$/i],
  ['word', /\.(docx?|docm|odt|rtf)$/i],
  ['excel', /\.(xlsx?|xlsm|ods|csv)$/i],
  ['powerpoint', /\.(pptx?|pptm|ppsx?|odp)$/i],
  ['json', /\.json$/i],
];

export function fileKind(file: { name: string; type?: string }): FileKind {
  const known = EXTENSIONS.find(([, pattern]) => pattern.test(file.name));
  if (known) return known[0];
  if (file.type === 'application/pdf') return 'pdf';
  return (['image', 'video', 'audio'] as const).find((kind) => file.type?.startsWith(`${kind}/`)) ?? 'other';
}

/** Dosya türüne göre önerilen araçlar, en çok işe yarayandan başlayarak. Yeni dosya aracı buraya da yazılır. */
const SUGGESTIONS: Record<FileKind, string[]> = {
  pdf: ['pdf-edit', 'pdf-compress', 'pdf-stamp', 'pdf-pages', 'pdf-crop', 'pdf-to-office', 'pdf-merger', 'pdf-to-image', 'pdf-ocr', 'pdf-password', 'media-info'],
  image: [
    'image-converter',
    'image-resizer',
    'background-remover',
    'document-scanner',
    'image-to-pdf',
    'image-text',
    'image-ocr',
    'image-upscaler',
    'object-remover',
    'image-blur',
    'image-collage',
    'passport-photo',
    'media-info',
  ],
  video: ['video-editor', 'video-to-gif', 'video-to-audio', 'audio-to-text', 'media-info'],
  audio: ['audio-editor', 'audio-to-text', 'media-info'],
  word: ['word-to-pdf', 'media-info'],
  excel: ['excel-to-pdf', 'table-viewer', 'media-info'],
  powerpoint: ['powerpoint-to-pdf', 'media-info'],
  json: ['json-formatter', 'table-viewer', 'media-info'],
  other: ['media-info'],
};

/** Birden çok dosyayla açılabilen araçlar, öneri sırasıyla */
const MULTIPLE = [
  'pdf-merger',
  'pdf-pages',
  'pdf-compress',
  'pdf-to-office',
  'pdf-password',
  'image-converter',
  'image-resizer',
  'image-text',
  'image-to-pdf',
  'document-scanner',
  'image-collage',
  'word-to-pdf',
  'excel-to-pdf',
  'powerpoint-to-pdf',
  'audio-editor',
  'video-editor',
  'video-to-audio',
];

export function suggestTools(files: { name: string; type?: string }[]): Tool[] {
  const kinds = new Set(files.map(fileKind));
  const [kind] = kinds;
  if (!kind || kinds.size > 1) return [];
  const ids = SUGGESTIONS[kind];
  return (files.length === 1 ? ids : MULTIPLE.filter((id) => ids.includes(id)))
    .map(getToolById)
    .filter((tool) => tool !== undefined);
}

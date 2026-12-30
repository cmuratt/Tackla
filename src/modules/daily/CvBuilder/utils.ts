import { toReadable } from '../../../config/heic';
import fontkit from '@pdf-lib/fontkit';
import {
  clip,
  closePath,
  endPath,
  appendBezierCurve,
  moveTo,
  PDFDocument,
  PDFString,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFFont,
} from 'pdf-lib';
import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import { fontFile, loadFonts } from './fonts';
import { layoutCv, PAGE } from './layout';
import type { Cv, CvSettings, Entry, Weight } from './types';

const DRAFT_KEY = 'tackla:cv';

export const newEntry = (): Entry => ({ id: Date.now() + Math.random(), title: '', place: '', start: '', end: '', text: '' });

export const emptyCv = (): Cv => ({
  name: '',
  headline: '',
  email: '',
  phone: '',
  city: '',
  links: '',
  photo: '',
  summary: '',
  jobs: [newEntry()],
  schools: [newEntry()],
  projects: [],
  skills: '',
  languages: '',
  extra: '',
});

export function loadDraft(): { cv: Cv; settings: Partial<CvSettings> } | null {
  try {
    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as {
      cv: Partial<Cv>;
      settings: Partial<CvSettings>;
    } | null;
    if (!stored?.cv) return null;
    return { cv: { ...emptyCv(), ...stored.cv }, settings: stored.settings ?? {} };
  } catch {
    return null; // depolama kapalı veya içerik bozuk
  }
}

/** Taslak yalnızca bu tarayıcıda durur. Kaydedilemezse false döner. */
export function saveDraft(cv: Cv, settings: CvSettings): boolean {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ cv, settings }));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // depolama kapalıysa silinecek taslak da yoktur
  }
}

/** Fotoğraf ortadan kare kesilir; yüz genelde üstte olduğu için dikey fotoğrafta pay yukarı verilir */
export async function readPhoto(file: File): Promise<string> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(await toReadable(file));
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(480, side);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) * 0.25,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height
  );
  image.close();
  return canvas.toDataURL('image/jpeg', 0.9);
}

const toColor = (hex: string) => {
  const value = parseInt(hex.slice(1), 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
};

export async function buildPdf(cv: Cv, settings: CvSettings): Promise<Blob> {
  await loadFonts(settings.template);
  const { marks, pages } = layoutCv(cv, settings);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(cv.name.trim() ? `${cv.name.trim()} - CV` : 'CV');
  if (cv.name.trim()) doc.setAuthor(cv.name.trim());
  doc.setLanguage(settings.language);
  const embed = async (weight: Weight): Promise<PDFFont> => {
    const response = await fetch(fontFile(settings.template, weight));
    if (!response.ok) throw new Error(t('Yazı tipleri yüklenemedi. İnternet bağlantınızı kontrol edin.'));
    return doc.embedFont(await response.arrayBuffer());
  };
  const [regular, bold] = await Promise.all([embed(400), embed(700)]);
  const photo = cv.photo ? await doc.embedJpg(cv.photo) : null;
  const sheets = Array.from({ length: pages }, () => doc.addPage([PAGE.width, PAGE.height]));

  for (const mark of marks) {
    const page = sheets[mark.page];
    if (mark.kind === 'text') {
      page.drawText(mark.text, {
        x: mark.x,
        y: PAGE.height - mark.y,
        size: mark.size,
        font: mark.weight === 700 ? bold : regular,
        color: toColor(mark.color),
      });
    } else if (mark.kind === 'rect') {
      const y = PAGE.height - mark.y - mark.height;
      page.drawRectangle({ x: mark.x, y, width: mark.width, height: mark.height, color: toColor(mark.color) });
    } else if (mark.kind === 'photo' && photo) {
      const r = mark.size / 2;
      const [cx, cy, k] = [mark.x + r, PAGE.height - mark.y - r, r * 0.5523];
      page.pushOperators(
        pushGraphicsState(),
        moveTo(cx - r, cy),
        appendBezierCurve(cx - r, cy + k, cx - k, cy + r, cx, cy + r),
        appendBezierCurve(cx + k, cy + r, cx + r, cy + k, cx + r, cy),
        appendBezierCurve(cx + r, cy - k, cx + k, cy - r, cx, cy - r),
        appendBezierCurve(cx - k, cy - r, cx - r, cy - k, cx - r, cy),
        closePath(),
        clip(),
        endPath()
      );
      page.drawImage(photo, { x: mark.x, y: cy - r, width: mark.size, height: mark.size });
      page.pushOperators(popGraphicsState());
    } else if (mark.kind === 'link') {
      const bottom = PAGE.height - mark.y - mark.height;
      const link = doc.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [mark.x, bottom, mark.x + mark.width, bottom + mark.height],
        Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(encodeURI(mark.url)) },
      });
      page.node.addAnnot(doc.context.register(link));
    }
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
}

export function downloadBlob(blob: Blob, name: string) {
  announceResult(blob, name);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Boş formda şablonun nasıl duracağını gösterir; metinler CV'nin dilinde */
export function sampleCv(language: CvSettings['language']): Cv {
  const isTurkish = language === 'tr';
  const entry = (title: string, place: string, start: string, end: string, text: string): Entry => ({
    ...newEntry(),
    title,
    place,
    start,
    end,
    text,
  });
  return {
    ...emptyCv(),
    name: isTurkish ? 'Defne Yıldırım' : 'Jordan Ellis',
    headline: isTurkish ? 'Bilgisayar Mühendisliği Öğrencisi' : 'Computer Engineering Student',
    email: isTurkish ? 'defne@example.com' : 'jordan@example.com',
    phone: isTurkish ? '0500 000 00 00' : '+1 555 010 0000',
    city: isTurkish ? 'Ankara' : 'Portland',
    links: 'example.com/portfolio',
    summary: isTurkish
      ? 'Son sınıf öğrencisiyim. Web uygulamaları geliştirmeyi ve ekip içinde çalışmayı seviyorum. Yazılım geliştirme alanında yarı zamanlı iş arıyorum.'
      : 'Final-year student who enjoys building web applications and working in teams. Looking for a part-time software development role.',
    jobs: isTurkish
      ? [
          entry('Yazılım Stajyeri', 'Örnek Yazılım', 'Haz 2026', 'Ağu 2026', 'Müşteri panelinin arama sayfasını geliştirdim\nHata kayıtlarını inceleyip 20 sorunu çözdüm'),
          entry('Kütüphane Asistanı', 'Örnek Üniversitesi', '2024', '2025', 'Ödünç verme masasında yarı zamanlı çalıştım.'),
        ]
      : [
          entry('Software Intern', 'Example Software', 'Jun 2026', 'Aug 2026', 'Built the search page of the customer dashboard\nReviewed error logs and fixed 20 issues'),
          entry('Library Assistant', 'Example University', '2024', '2025', 'Worked part-time at the lending desk.'),
        ],
    schools: [
      isTurkish
        ? entry('Bilgisayar Mühendisliği, Lisans', 'Örnek Üniversitesi', '2023', '2027', 'Not ortalaması: 3,40 / 4,00')
        : entry('BSc Computer Engineering', 'Example University', '2023', '2027', 'GPA: 3.40 / 4.00'),
    ],
    projects: [
      isTurkish
        ? entry('Ders Programı Uygulaması', '', '2025', '', 'Öğrencilerin çakışan dersleri gördüğü bir web uygulaması yaptım.')
        : entry('Timetable App', '', '2025', '', 'Built a web app that shows students their clashing classes.'),
    ],
    skills: isTurkish ? 'TypeScript, React, Python, SQL, Git, Takım çalışması' : 'TypeScript, React, Python, SQL, Git, Teamwork',
    languages: isTurkish ? 'Türkçe (ana dil), İngilizce (B2)' : 'English (native), Spanish (B2)',
  };
}

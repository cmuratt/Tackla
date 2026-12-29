export interface Entry {
  id: number;
  /** Pozisyon, bölüm veya proje adı */
  title: string;
  /** Şirket veya okul */
  place: string;
  start: string;
  end: string;
  text: string;
}

export interface Cv {
  name: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  links: string;
  /** Küçültülmüş JPEG veri adresi */
  photo: string;
  summary: string;
  jobs: Entry[];
  schools: Entry[];
  projects: Entry[];
  skills: string;
  languages: string;
  extra: string;
}

export type Template = 'modern' | 'classic' | 'plain';
export type CvLanguage = 'tr' | 'en';

export interface CvSettings {
  template: Template;
  color: string;
  language: CvLanguage;
}

export type Weight = 400 | 700;

/** Ölçüler punto, sayfanın sol üstünden. Önizleme de PDF de aynı listeyi çizer. */
export type Mark =
  | { kind: 'text'; page: number; x: number; y: number; text: string; size: number; weight: Weight; color: string }
  | { kind: 'rect'; page: number; x: number; y: number; width: number; height: number; color: string }
  | { kind: 'photo'; page: number; x: number; y: number; size: number }
  | { kind: 'link'; page: number; x: number; y: number; width: number; height: number; url: string };

export interface Layout {
  marks: Mark[];
  pages: number;
}

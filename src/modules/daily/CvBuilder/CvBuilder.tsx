import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, Trash2 } from 'lucide-react';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { isEnglish, t, type MessageKey } from '../../../i18n';
import { EntryList } from './EntryList';
import { loadFonts } from './fonts';
import { layoutCv } from './layout';
import { Preview } from './Preview';
import type { Cv, CvSettings, Template } from './types';
import { buildPdf, clearDraft, downloadBlob, emptyCv, loadDraft, readPhoto, sampleCv, saveDraft } from './utils';

const tool = getToolById('cv-builder')!;

/** Belgeye basılan renkler; arayüz teması değildir */
const COLORS = ['#1f3a5f', '#8c1218', '#1f5c4a', '#5b3a6b', '#33383e'];

const FIELDS: { key: 'name' | 'headline' | 'email' | 'phone' | 'city'; label: MessageKey; type: string; auto: string }[] = [
  { key: 'name', label: 'Ad soyad', type: 'text', auto: 'name' },
  { key: 'headline', label: 'Unvan', type: 'text', auto: 'organization-title' },
  { key: 'email', label: 'E-posta', type: 'email', auto: 'email' },
  { key: 'phone', label: 'Telefon', type: 'tel', auto: 'tel' },
  { key: 'city', label: 'Şehir', type: 'text', auto: 'address-level2' },
];

const AREAS: { key: 'skills' | 'languages' | 'extra'; label: MessageKey; hint: MessageKey }[] = [
  { key: 'skills', label: 'Yetenekler', hint: 'Virgülle ayırın' },
  { key: 'languages', label: 'Diller', hint: 'Örneğin: Türkçe (ana dil), İngilizce (B2)' },
  { key: 'extra', label: 'Ek bilgiler', hint: 'Sertifika, ödül, ehliyet, referans' },
];

const hasContent = (cv: Cv) => {
  const { jobs, schools, projects, ...rest } = cv;
  return (
    Object.values(rest).some((value) => value.trim()) ||
    [...jobs, ...schools, ...projects].some(({ title, place, text }) => title.trim() || place.trim() || text.trim())
  );
};

export default function CvBuilder() {
  const [draft] = useState(loadDraft);
  const [cv, setCv] = useState<Cv>(() => draft?.cv ?? emptyCv());
  const [settings, setSettings] = useState<CvSettings>(() => ({
    template: 'modern',
    color: COLORS[0],
    language: isEnglish() ? 'en' : 'tr',
    ...draft?.settings,
  }));
  const [ready, setReady] = useState<Template | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  const isFilled = hasContent(cv);

  useEffect(() => {
    let isCurrent = true;
    loadFonts(settings.template)
      .catch(() => {
        if (isCurrent) setError(t('Yazı tipleri yüklenemedi. İnternet bağlantınızı kontrol edin.'));
      })
      .then(() => {
        if (isCurrent) setReady(settings.template);
      });
    return () => {
      isCurrent = false;
    };
  }, [settings.template]);

  // Örnek taslak sayılmaz; her tuşta değil, yazmaya ara verilince kaydedilir
  useEffect(() => {
    if (isSample || !isFilled) return;
    const save = () => {
      if (!saveDraft(cv, settings)) setError(t('Taslak bu tarayıcıya kaydedilemedi. Sayfayı kapatmadan PDF olarak indirin.'));
    };
    const timer = setTimeout(save, 500);
    window.addEventListener('pagehide', save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', save);
    };
  }, [cv, settings, isSample, isFilled]);

  const layout = useMemo(
    () => (ready === settings.template ? layoutCv(cv, settings) : null),
    [cv, settings, ready]
  );

  const update = (patch: Partial<Cv>) => {
    setIsSample(false);
    setCv((prev) => ({ ...prev, ...patch }));
  };

  const clear = () => {
    clearDraft();
    setCv(emptyCv());
    setIsSample(false);
    setIsAsking(false);
  };

  const handleDownload = async () => {
    setError(null);
    setIsBusy(true);
    try {
      const blob = await buildPdf(cv, settings);
      const name = cv.name.trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_');
      downloadBlob(blob, name ? `${name}_CV.pdf` : 'CV.pdf');
    } catch (err) {
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="surface p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="display text-lg">{t('Kişisel bilgiler')}</h2>
                {!isFilled && (
                  <button
                    type="button"
                    className="btn-ghost px-3 text-sm"
                    onClick={() => {
                      setCv(sampleCv(settings.language));
                      setIsSample(true);
                    }}
                  >
                    {t('Örnekle doldur')}
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {FIELDS.map(({ key, label, type, auto }) => (
                  <label key={key} className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
                    {t(label)}
                    <input
                      type={type}
                      value={cv[key]}
                      maxLength={120}
                      autoComplete={auto}
                      onChange={(e) => update({ [key]: e.target.value })}
                      className="input-base w-full font-normal"
                    />
                  </label>
                ))}
                <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
                  {t('Bağlantılar (her satıra bir tane)')}
                  <textarea
                    value={cv.links}
                    rows={1}
                    placeholder="linkedin.com/in/..."
                    onChange={(e) => update({ links: e.target.value })}
                    className="input-base w-full resize-y font-normal"
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {cv.photo && <img src={cv.photo} alt={t('Fotoğrafınız')} className="size-14 rounded-full" />}
                <button type="button" onClick={() => photoRef.current?.click()} className="btn-ghost px-3 text-sm">
                  <ImagePlus size={16} />
                  {cv.photo ? t('Fotoğrafı değiştir') : t('Fotoğraf ekle (isteğe bağlı)')}
                </button>
                {cv.photo && (
                  <button type="button" onClick={() => update({ photo: '' })} className="btn-ghost px-3 text-sm">
                    <Trash2 size={15} />
                    {t('Fotoğrafı kaldır')}
                  </button>
                )}
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="hidden"
                  aria-label={t('Fotoğraf seç')}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      update({ photo: await readPhoto(file) });
                    } catch (err) {
                      setError((err as Error).message);
                    }
                  }}
                />
              </div>
              <label className="mt-3 flex flex-col gap-1 text-sm font-semibold">
                {t('Kendinizi kısaca anlatın')}
                <textarea
                  value={cv.summary}
                  rows={3}
                  onChange={(e) => update({ summary: e.target.value })}
                  className="input-base w-full resize-y font-normal"
                />
              </label>
            </section>

            <EntryList
              title="İş deneyimi"
              labels={{ title: 'Pozisyon', place: 'Şirket', add: 'İş ekle', text: 'Neler yaptınız? (her satır bir madde)' }}
              entries={cv.jobs}
              onChange={(jobs) => update({ jobs })}
            />
            <EntryList
              title="Eğitim"
              labels={{ title: 'Bölüm', place: 'Okul', add: 'Okul ekle', text: 'Ek bilgi (not ortalaması, tez)' }}
              entries={cv.schools}
              onChange={(schools) => update({ schools })}
            />
            <EntryList
              title="Projeler"
              labels={{ title: 'Proje adı', place: 'Kurum veya bağlantı', add: 'Proje ekle', text: 'Neler yaptınız? (her satır bir madde)' }}
              entries={cv.projects}
              onChange={(projects) => update({ projects })}
            />
            <section className="surface flex flex-col gap-3 p-5">
              {AREAS.map(({ key, label, hint }) => (
                <label key={key} className="flex flex-col gap-1 text-sm font-semibold">
                  {t(label)}
                  <textarea
                    value={cv[key]}
                    rows={2}
                    placeholder={t(hint)}
                    onChange={(e) => update({ [key]: e.target.value })}
                    className="input-base w-full resize-y font-normal"
                  />
                </label>
              ))}
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4">
            <div className="surface flex flex-col gap-4 p-4">
              <Segmented
                name="cv-template"
                legend={t('Şablon')}
                value={settings.template}
                onChange={(template) => setSettings({ ...settings, template })}
                options={[
                  { value: 'modern', label: t('Modern') },
                  { value: 'classic', label: t('Klasik') },
                  { value: 'plain', label: t('Sade') },
                ]}
              />
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div role="group" aria-label={t('Renk')} className="flex items-center gap-2">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={color}
                      aria-pressed={settings.color === color}
                      onClick={() => setSettings({ ...settings, color })}
                      className={`size-8 rounded-full border border-line-strong ${
                        settings.color === color ? 'outline-2 outline-offset-2 outline-ink' : ''
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label={t('Başka renk')}
                    title={t('Başka renk')}
                    value={settings.color}
                    onChange={(e) => setSettings({ ...settings, color: e.target.value })}
                    className="h-8 w-10 cursor-pointer rounded border border-line-strong bg-transparent"
                  />
                </div>
                <Segmented
                  name="cv-language"
                  legend={t('CV dili')}
                  value={settings.language}
                  onChange={(language) => {
                    setSettings({ ...settings, language });
                    if (isSample) setCv(sampleCv(language));
                  }}
                  options={[
                    { value: 'tr', label: 'TR' },
                    { value: 'en', label: 'EN' },
                  ]}
                />
              </div>
              <button
                type="button"
                disabled={isBusy || !isFilled}
                onClick={handleDownload}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <Download size={18} />
                {isBusy ? t('Hazırlanıyor...') : t('PDF indir')}
              </button>
            </div>
            <div className="max-h-[78vh] overflow-y-auto">
              {layout && <Preview layout={layout} template={settings.template} photo={cv.photo} />}
            </div>
            <div className="text-sm text-muted">
              <p>{t('Yazdıklarınız yalnızca bu tarayıcıda taslak olarak saklanır. Ortak bilgisayardaysanız işiniz bitince silin.')}</p>
              {isFilled &&
                (isAsking ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{t('Bütün bilgiler silinsin mi?')}</span>
                    <button type="button" onClick={clear} className="btn-ghost px-3 text-sm text-bad">
                      {t('Evet, sil')}
                    </button>
                    <button type="button" onClick={() => setIsAsking(false)} className="btn-ghost px-3 text-sm">
                      {t('Vazgeç')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => (isSample ? clear() : setIsAsking(true))}
                    className="mt-1 underline underline-offset-4 hover:text-ink"
                  >
                    {isSample ? t('Örneği temizle') : t('Taslağı sil')}
                  </button>
                ))}
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}

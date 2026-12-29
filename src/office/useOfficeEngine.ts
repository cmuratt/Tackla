import { useCallback, useEffect, useState } from 'react';
import { t } from '../i18n';
import { canUseEngine, closeEngine, convertOffice, UnreadableFileError, type EngineJob, type EngineStep } from './engine';
import { canReadLocalFonts, fontsUsedBy, requestLocalFonts, type LocalFont } from './fonts';
import { fixSlides } from './slides';
import { ensureIsolation } from './isolation';

/** Sayfalar arasında gezerken izin yeniden istenmesin */
let localFonts: LocalFont[] | null = null;

export function stepText(step: EngineStep, percent: number): string {
  if (step === 'download') return t('Dönüştürücü indiriliyor: %{0}', percent);
  if (step === 'start') return t('Dönüştürücü başlatılıyor');
  if (step === 'open') return t('Belge açılıyor');
  return t('PDF hazırlanıyor');
}

export async function pageCount(pdf: Blob): Promise<number> {
  const { PDFDocument } = await import('pdf-lib');
  return (await PDFDocument.load(await pdf.arrayBuffer(), { ignoreEncryption: true })).getPageCount();
}

/** Belgeyi LibreOffice ile çevirir; motor bu cihazda çalışmıyorsa null döner */
export function useOfficeEngine() {
  const [hasFonts, setHasFonts] = useState(localFonts !== null);
  /** Motorun neden çalışmadığı; sade dönüştürücü uyarısında gösterilir */
  const [failure, setFailure] = useState('');

  useEffect(() => {
    ensureIsolation();
    return closeEngine;
  }, []);

  const toggleFonts = async (isOn: boolean) => {
    if (!isOn) {
      localFonts = null;
      setHasFonts(false);
      return;
    }
    try {
      localFonts = await requestLocalFonts();
      setHasFonts(true);
    } catch {
      setHasFonts(false); // İzin verilmedi; benzer yazı tipleriyle devam edilir
    }
  };

  const convert = useCallback(
    async (file: File, onStatus: (text: string) => void, job: Partial<Pick<EngineJob, 'format' | 'options'>> = {}) => {
      if (!canUseEngine()) {
        setFailure(navigator.serviceWorker?.controller ? 'isolation' : 'service worker');
        return null;
      }
      try {
        const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase() ?? '';
        // Bozuk dosyada hatayı motor bildirir
        const source = /^pp[ts][xm]$/.test(extension) ? await fixSlides(file).catch(() => file) : file;
        return await convertOffice({
          ...job,
          file: new Uint8Array(await source.arrayBuffer()),
          extension,
          fonts: localFonts ? await fontsUsedBy(file, localFonts) : [],
          onStep: (step, percent) => onStatus(stepText(step, percent)),
        });
      } catch (err) {
        if (err instanceof UnreadableFileError) {
          throw new Error(t('Dosya açılamadı. Bozuk veya parolalı olabilir.'), { cause: err });
        }
        console.warn('Office dönüştürücüsü çalışmadı', err);
        setFailure((err as Error).message || String(err));
        return null;
      }
    },
    []
  );

  return { convert, failure, hasFonts, toggleFonts, canAskFonts: canReadLocalFonts() && canUseEngine() };
}

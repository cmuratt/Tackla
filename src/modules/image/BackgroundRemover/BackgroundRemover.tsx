import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { createMatteWorker, downloadBlob, exportCutout, removeBackground } from './utils';

const tool = getToolById('background-remover')!;

const COLORS = ['#ffffff', '#000000', '#d6e6f5', '#8f1419'];

export default function BackgroundRemover() {
  const [name, setName] = useState('');
  const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worker = useRef<Worker | null>(null);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !cutout) return;
    canvas.width = cutout.width;
    canvas.height = cutout.height;
    canvas.getContext('2d')?.drawImage(cutout, 0, 0);
  }, [cutout]);

  const open = async ([file]: File[]) => {
    setError(null);
    setCutout(null);
    setName(file.name);
    setIsBusy(true);
    try {
      worker.current ??= createMatteWorker();
      setCutout(await removeBackground(file, worker.current));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownload = async () => {
    if (!cutout) return;
    try {
      const blob = await exportCutout(cutout, color);
      const base = name.replace(/\.[^.]+$/, '');
      downloadBlob(blob, `${t('{0}_arkaplansiz', base)}.${color ? 'jpg' : 'png'}`);
    } catch (err) {
      setError((err as Error).message);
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
        <FileDrop
          accept="image/*"
          compact={cutout !== null || isBusy}
          disabled={isBusy}
          title={cutout || isBusy ? name : t('Fotoğrafı buraya sürükleyin')}
          hint={t('En iyi sonucu insan fotoğraflarında verir, hayvan ve belirgin nesnelerde de deneyebilirsiniz.')}
          buttonLabel={cutout || isBusy ? t('Farklı Görsel Seç') : t('Fotoğraf seç')}
          onFiles={open}
        />

        {isBusy && (
          <div className="surface p-10 text-center" role="status">
            <p className="font-semibold">{t('Arka plan siliniyor')}</p>
            <p className="mt-1 text-sm text-muted">
              {t('İlk kullanımda yaklaşık 20 MB model iner, sonrakiler hızlıdır.')}
            </p>
          </div>
        )}

        {cutout && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface p-3">
              <canvas
                ref={canvasRef}
                role="img"
                aria-label={t('Arka planı silinmiş fotoğraf')}
                className="mx-auto block max-h-[70vh] max-w-full rounded-lg"
                style={
                  color
                    ? { background: color }
                    : { background: 'repeating-conic-gradient(#d5dade 0 25%, #ffffff 0 50%) 0 0 / 24px 24px' }
                }
              />
            </div>
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-3 p-4">
                <span className="text-sm font-semibold">{t('Yeni arka plan')}</span>
                <button
                  type="button"
                  aria-pressed={color === null}
                  onClick={() => setColor(null)}
                  className="rounded-md bg-sunken px-3 py-2 text-sm aria-pressed:bg-ink aria-pressed:text-paper"
                >
                  {t('Saydam')}
                </button>
                <div className="flex items-center gap-2">
                  {COLORS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-label={item}
                      aria-pressed={color === item}
                      onClick={() => setColor(item)}
                      className="size-8 rounded-full border border-line-strong aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
                      style={{ background: item }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label={t('Özel renk')}
                    value={color ?? '#ffffff'}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border border-line bg-panel p-0.5"
                  />
                </div>
              </div>
              <button type="button" onClick={handleDownload} className="btn-accent justify-center py-3">
                <Download size={18} />
                {color ? t('JPG indir') : t('PNG indir')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}

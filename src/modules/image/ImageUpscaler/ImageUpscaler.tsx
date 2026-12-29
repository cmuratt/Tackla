import { useEffect, useRef, useState } from 'react';
import { Download, Maximize2, X } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { createUpscaleWorker, loadImage, MAX_PIXELS, upscale, type Factor } from './utils';

const tool = getToolById('image-upscaler')!;

interface Source {
  name: string;
  url: string;
  image: ImageBitmap;
}

interface Result {
  url: string;
  factor: Factor;
}

export default function ImageUpscaler() {
  const [source, setSource] = useState<Source | null>(null);
  const [factor, setFactor] = useState<Factor>('2');
  const [result, setResult] = useState<Result | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [split, setSplit] = useState(50);
  const [error, setError] = useState<string | null>(null);

  const worker = useRef<Worker | null>(null);
  /** İptal edilen işin geç gelen sonucu yok sayılır */
  const job = useRef(0);

  const stopWorker = () => {
    job.current += 1;
    worker.current?.terminate();
    worker.current = null;
  };

  useEffect(() => stopWorker, []);

  useEffect(
    () => () => {
      if (source) {
        URL.revokeObjectURL(source.url);
        source.image.close();
      }
    },
    [source]
  );

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );

  const open = async ([file]: File[]) => {
    setError(null);
    try {
      const image = await loadImage(file);
      if (image.width * image.height > MAX_PIXELS) {
        setError(
          t('Bu fotoğraf zaten büyük ({0} x {1}). En fazla 1,5 megapiksellik fotoğraflar büyütülür.', String(image.width), String(image.height))
        );
        image.close();
        return;
      }
      setResult(null);
      setSource({ name: file.name, url: URL.createObjectURL(file), image });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const run = async () => {
    if (!source) return;
    setError(null);
    setResult(null);
    setProgress(0);
    const id = ++job.current;
    try {
      worker.current ??= createUpscaleWorker();
      const blob = await upscale(source.image, factor, worker.current, (percent) => {
        if (job.current === id) setProgress(percent);
      });
      if (job.current !== id) return;
      setSplit(50);
      setResult({ url: URL.createObjectURL(blob), factor });
    } catch (err) {
      if (job.current === id) setError((err as Error).message);
    } finally {
      if (job.current === id) setProgress(null);
    }
  };

  const cancel = () => {
    stopWorker();
    setProgress(null);
  };

  const isBusy = progress !== null;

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
          compact={source !== null}
          disabled={isBusy}
          title={source ? source.name : t('Küçük veya bulanık fotoğrafı buraya sürükleyin')}
          hint={t('En fazla 1,5 megapiksel, örneğin 1400 x 1000.')}
          buttonLabel={source ? t('Farklı Görsel Seç') : t('Fotoğraf seç')}
          onFiles={open}
        />

        {source && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface flex flex-col gap-3 p-3">
              <div className="relative mx-auto w-fit overflow-hidden rounded-lg">
                <img
                  src={result?.url ?? source.url}
                  alt={result ? t('Büyütülmüş fotoğraf') : source.name}
                  className="block max-h-[70vh] max-w-full"
                  style={{ width: source.image.width * Number(factor) }}
                />
                {result && (
                  <>
                    <img
                      src={source.url}
                      alt=""
                      className="absolute inset-0 size-full"
                      style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                    />
                    <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-paper" style={{ left: `${split}%` }} />
                  </>
                )}
              </div>
              {result && (
                <label className="flex items-center gap-3 text-sm text-muted">
                  {t('Önce')}
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={split}
                    aria-label={t('Önce ve sonra karşılaştırması')}
                    onChange={(e) => setSplit(Number(e.target.value))}
                    className="min-w-0 flex-1 accent-enamel"
                  />
                  {t('Sonra')}
                </label>
              )}
            </div>
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <fieldset disabled={isBusy} className="contents">
                  <Segmented
                    name="upscale-factor"
                    legend={t('Büyütme')}
                    value={factor}
                    onChange={(value) => {
                      setFactor(value);
                      setResult(null);
                    }}
                    options={[
                      { value: '2', label: t('2 kat') },
                      { value: '4', label: t('4 kat') },
                    ]}
                  />
                </fieldset>
                <p className="text-sm text-muted">
                  {source.image.width} x {source.image.height} → {source.image.width * Number(factor)} x{' '}
                  {source.image.height * Number(factor)}
                </p>
                <button
                  type="button"
                  onClick={run}
                  disabled={isBusy}
                  className={`${result ? 'btn-ghost' : 'btn-accent'} justify-center py-3 disabled:opacity-50`}
                >
                  <Maximize2 size={18} />
                  {isBusy ? t('Büyütülüyor: %{0}', String(progress)) : t('Fotoğrafı büyüt')}
                </button>
                {isBusy && (
                  <button type="button" onClick={cancel} className="btn-ghost justify-center">
                    <X size={18} />
                    {t('İptal')}
                  </button>
                )}
                <p className="text-sm text-muted">
                  {t('Kaybolan ayrıntıyı geri getirmez, tahmin eder. Ekran kartı kullanılamayan cihazlarda birkaç dakika sürebilir.')}
                </p>
              </div>
              {result && (
                <a
                  href={result.url}
                  download={`${source.name.replace(/\.[^.]+$/, '')}_${result.factor}x.jpg`}
                  className="btn-accent justify-center py-3"
                >
                  <Download size={18} />
                  {t('JPG indir')}
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}

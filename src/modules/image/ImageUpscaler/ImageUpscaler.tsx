import { useEffect, useRef, useState } from 'react';
import { Download, Maximize2, X } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { t } from '../../../i18n';
import { CompareView } from './CompareView';
import {
  createUpscaleWorker,
  cropImage,
  loadImage,
  MAX_PIXELS,
  previewCrop,
  upscale,
  type Crop,
  type Factor,
} from './utils';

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

interface Preview {
  beforeUrl: string;
  afterUrl: string;
  crop: Crop;
}

export default function ImageUpscaler() {
  const [source, setSource] = useState<Source | null>(null);
  const [factor, setFactor] = useRemembered<Factor>('upscale', '2');
  const [result, setResult] = useState<Result | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, `${source?.name.replace(/\.[^.]+$/, '')}_${result?.factor}x.jpg`);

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

  useEffect(
    () => () => {
      if (preview) {
        URL.revokeObjectURL(preview.beforeUrl);
        URL.revokeObjectURL(preview.afterUrl);
      }
    },
    [preview]
  );

  /** Bütün fotoğrafı beklemeden küçük bir parçada kalite farkını gösterir */
  const previewOf = async (image: ImageBitmap, centerX: number, centerY: number) => {
    setError(null);
    setIsPreviewing(true);
    const id = ++job.current;
    try {
      const crop = previewCrop(image, centerX, centerY);
      const { bitmap, blob } = await cropImage(image, crop);
      worker.current ??= createUpscaleWorker();
      const after = await upscale(bitmap, '4', worker.current, () => undefined);
      bitmap.close();
      if (job.current !== id) return;
      setPreview({ beforeUrl: URL.createObjectURL(blob), afterUrl: URL.createObjectURL(after), crop });
    } catch (err) {
      if (job.current === id) setError((err as Error).message);
    } finally {
      if (job.current === id) setIsPreviewing(false);
    }
  };

  const showPreview = (centerX: number, centerY: number) => {
    if (source) previewOf(source.image, centerX, centerY);
  };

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
      setPreview(null);
      setSource({ name: file.name, url: URL.createObjectURL(file), image });
      previewOf(image, 0.5, 0.5);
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

  const isBusy = progress !== null || isPreviewing;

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
              {result ? (
                <CompareView
                  key={result.url}
                  beforeUrl={source.url}
                  afterUrl={result.url}
                  width={source.image.width * Number(result.factor)}
                  height={source.image.height * Number(result.factor)}
                />
              ) : (
                <>
                  {preview && (
                    <CompareView
                      key={preview.afterUrl}
                      beforeUrl={preview.beforeUrl}
                      afterUrl={preview.afterUrl}
                      width={preview.crop.width * 4}
                      height={preview.crop.height * 4}
                    />
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      // Klavyeyle basılınca konum gelmez, orta kullanılır
                      const isPointer = e.detail > 0;
                      showPreview(
                        isPointer ? (e.clientX - rect.left) / rect.width : 0.5,
                        isPointer ? (e.clientY - rect.top) / rect.height : 0.5
                      );
                    }}
                    title={t('Önizlemek için bir yere tıklayın')}
                    className="relative mx-auto block w-fit overflow-hidden rounded-lg enabled:cursor-zoom-in"
                  >
                    <img
                      src={source.url}
                      alt={source.name}
                      className={`block max-w-full ${preview ? 'max-h-48' : 'max-h-[70vh]'}`}
                    />
                    {preview && (
                      <span
                        className="absolute border-2 border-white outline outline-black/60"
                        style={{
                          left: `${(preview.crop.x / source.image.width) * 100}%`,
                          top: `${(preview.crop.y / source.image.height) * 100}%`,
                          width: `${(preview.crop.width / source.image.width) * 100}%`,
                          height: `${(preview.crop.height / source.image.height) * 100}%`,
                        }}
                      />
                    )}
                  </button>
                  <p className="text-center text-sm text-muted" role="status">
                    {isPreviewing
                      ? t('Önizleme hazırlanıyor…')
                      : t('Kalite farkını görmek için fotoğrafta bir yere tıklayın, çubuğu kaydırın.')}
                  </p>
                </>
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
                  {progress !== null ? t('Büyütülüyor: %{0}', String(progress)) : t('Fotoğrafı büyüt')}
                </button>
                {progress !== null && (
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

import { useState, useRef, useEffect, type FC, type RefObject } from 'react';
import ReactCrop, { type Crop, type PixelCrop, type PercentCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {
  Crop as CropIcon,
  Eye,
} from 'lucide-react';
import type { EditorSettings, OriginalImageInfo } from './types';
import { getNumericAspectRatio, renderProcessedCanvas } from './utils';
import { t } from '../../../i18n';

interface EditorCanvasAreaProps {
  imageInfo: OriginalImageInfo;
  imageRef: RefObject<HTMLImageElement | null>;
  settings: EditorSettings;
  crop: Crop | undefined;
  onCropChange: (crop: PixelCrop, percentCrop: PercentCrop) => void;
  onImageLoad: (e: React.SyntheticEvent<HTMLImageElement>) => void;
  completedCrop: PixelCrop | undefined;
}

export const EditorCanvasArea: FC<EditorCanvasAreaProps> = ({
  imageInfo,
  imageRef,
  settings,
  crop,
  onCropChange,
  onImageLoad,
  completedCrop,
}) => {
  const [activeTab, setActiveTab] = useState<'crop' | 'preview'>('crop');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const aspect = getNumericAspectRatio(settings.aspectRatio);

  // Live Canvas Preview update
  useEffect(() => {
    if (activeTab === 'preview' && imageRef.current && previewCanvasRef.current) {
      try {
        const rendered = renderProcessedCanvas(imageRef.current, settings, completedCrop);
        const targetCanvas = previewCanvasRef.current;
        targetCanvas.width = rendered.width;
        targetCanvas.height = rendered.height;
        const ctx = targetCanvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
          ctx.drawImage(rendered, 0, 0);
        }
      } catch {
        // Handle render failure gracefully
      }
    }
  }, [activeTab, settings, completedCrop, imageRef]);

  const isRotated90 = settings.rotation === 90 || settings.rotation === 270;
  const currentOutputW = isRotated90 ? settings.targetHeight : settings.targetWidth;
  const currentOutputH = isRotated90 ? settings.targetWidth : settings.targetHeight;

  return (
    <div className="flex flex-col gap-3">
      {/* ─── Mode Selector Tab ─── */}
      <div className="surface flex items-center justify-between p-2">
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-sunken border border-line">
          <button
            type="button"
            onClick={() => setActiveTab('crop')}
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'crop'
                ? 'bg-ink text-paper'
                : 'text-muted hover:text-ink hover:bg-sunken'
            }`}
          >
            <CropIcon size={14} />
            <span>{t('Kırpma & Seçim Modu')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'preview'
                ? 'bg-ink text-paper'
                : 'text-muted hover:text-ink hover:bg-sunken'
            }`}
          >
            <Eye size={14} />
            <span>{t('Canlı Çıktı Önizleme')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-muted px-2">
          <span>{t('Çıktı:')}</span>
          <span className="font-semibold text-ink">
            {currentOutputW} × {currentOutputH} px
          </span>
        </div>
      </div>

      {/* ─── Main Workspace Box ─── */}
      <div className="relative min-h-[460px] sm:min-h-[520px] max-h-[75vh] rounded-lg border border-line bg-sunken flex items-center justify-center p-4 overflow-auto select-none">

        {activeTab === 'crop' ? (
          /* ─── Mode 1: Interactive ReactCrop View ─── */
          <div className="relative flex flex-col items-center justify-center max-w-full">
            <ReactCrop
              crop={crop}
              onChange={(c, percentCrop) => onCropChange(c, percentCrop)}
              aspect={aspect}
              className="max-h-[65vh] max-w-full rounded-lg overflow-hidden border border-line"
            >
              <img
                ref={imageRef}
                src={imageInfo.url}
                alt={imageInfo.name}
                onLoad={onImageLoad}
                style={{
                  transform: `rotate(${settings.rotation}deg) scaleX(${
                    settings.flipH ? -1 : 1
                  }) scaleY(${settings.flipV ? -1 : 1})`,
                  maxHeight: '65vh',
                  maxWidth: '100%',
                  objectFit: 'contain',
                  transition: 'transform 0.15s ease-out',
                }}
              />
            </ReactCrop>

            {completedCrop && completedCrop.width > 0 && (
              <div className="mt-3 text-sm text-muted flex items-center gap-2">
                <span>{t('Kırpma:')}</span>
                <span className="font-semibold text-ink">
                  {Math.round(completedCrop.width)} × {Math.round(completedCrop.height)} px
                </span>
              </div>
            )}
          </div>
        ) : (
          /* ─── Mode 2: Live Canvas Output Preview ─── */
          <div className="relative flex flex-col items-center justify-center max-w-full">
            <canvas
              ref={previewCanvasRef}
              className="max-h-[65vh] max-w-full rounded-lg border border-line object-contain"
            />
            <div className="mt-3 text-sm text-muted flex items-center gap-2">
              <span>{t('Gerçek Piksel Çıktısı:')}</span>
              <span className="font-semibold text-ink">
                {currentOutputW} × {currentOutputH} px
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

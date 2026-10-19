import { useState, useRef, useEffect, type FC, type RefObject } from 'react';
import ReactCrop, { type Crop, type PixelCrop, type PercentCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {
  Crop as CropIcon,
  Eye,
  Sparkles,
} from 'lucide-react';
import type { EditorSettings, OriginalImageInfo } from './types';
import { getNumericAspectRatio, renderProcessedCanvas } from './utils';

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
      <div className="flex items-center justify-between p-2 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-md">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/20 border border-white/5">
          <button
            type="button"
            onClick={() => setActiveTab('crop')}
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'crop'
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
            }`}
          >
            <CropIcon size={14} />
            <span>Kırpma & Seçim Modu</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'preview'
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
            }`}
          >
            <Eye size={14} />
            <span>Canlı Çıktı Önizleme</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-secondary)] px-2">
          <span>Çıktı:</span>
          <span className="font-semibold text-emerald-400">
            {currentOutputW} × {currentOutputH} px
          </span>
        </div>
      </div>

      {/* ─── Main Workspace Box ─── */}
      <div className="relative min-h-[460px] sm:min-h-[520px] max-h-[75vh] rounded-3xl border border-[var(--border-subtle)] bg-[#0d0f17] flex items-center justify-center p-4 overflow-auto shadow-inner select-none">
        {/* Checkerboard Pattern for Transparency */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none rounded-3xl"
          style={{
            backgroundImage: `radial-gradient(#ffffff 1px, transparent 1px)`,
            backgroundSize: '20px 20px',
          }}
        />

        {activeTab === 'crop' ? (
          /* ─── Mode 1: Interactive ReactCrop View ─── */
          <div className="relative flex flex-col items-center justify-center max-w-full">
            <ReactCrop
              crop={crop}
              onChange={(c, percentCrop) => onCropChange(c, percentCrop)}
              aspect={aspect}
              className="max-h-[65vh] max-w-full rounded-xl overflow-hidden shadow-2xl border border-white/10"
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
              <div className="mt-3 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/10 text-xs font-mono text-violet-300 shadow-lg flex items-center gap-2">
                <span>Kırpma:</span>
                <span className="font-bold text-white">
                  {Math.round(completedCrop.width)} × {Math.round(completedCrop.height)} px
                </span>
              </div>
            )}
          </div>
        ) : (
          /* ─── Mode 2: Live Canvas Output Preview ─── */
          <div className="relative flex flex-col items-center justify-center max-w-full animate-fade-in">
            <canvas
              ref={previewCanvasRef}
              className="max-h-[65vh] max-w-full rounded-xl shadow-2xl border border-white/10 object-contain"
            />
            <div className="mt-3 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/10 text-xs font-mono text-zinc-300 shadow-lg flex items-center gap-2">
              <Sparkles size={12} className="text-emerald-400" />
              <span>Gerçek Piksel Çıktısı:</span>
              <span className="font-bold text-emerald-300">
                {currentOutputW} × {currentOutputH} px
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

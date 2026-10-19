import { useState, useRef, useEffect, type FC, type ChangeEvent, type DragEvent } from 'react';
import jsQR from 'jsqr';
import {
  Upload,
  Camera,
  CameraOff,
  Copy,
  Check,
  ExternalLink,
  Wifi,
  FileUp,
  AlertCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ScanMethod } from './types';
import { isUrl, parseWifi } from './utils';

export const QrScanner: FC = () => {
  const [scanMethod, setScanMethod] = useState<ScanMethod>('file');
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameId = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Stop camera stream cleanly
  const stopCamera = () => {
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Process an Image File
  const handleImageFile = (file: File) => {
    setErrorMessage(null);
    setScannedResult(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setImagePreview(dataUrl);

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0, img.width, img.height);

        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code && code.data) {
          setScannedResult(code.data);
          navigator.vibrate?.(100);
        } else {
          setErrorMessage('Görselde okunabilir bir QR kod bulunamadı. Lütfen daha net veya aydınlık bir görsel deneyin.');
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Drag & drop handlers
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type.startsWith('image/')) {
      handleImageFile(files[0]);
    } else {
      setErrorMessage('Lütfen geçerli bir resim dosyası (PNG, JPG, WebP) yükleyin.');
    }
  };

  // Start Camera Stream
  const startCamera = async () => {
    setErrorMessage(null);
    setScannedResult(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.play();
        setIsCameraActive(true);
        animationFrameId.current = requestAnimationFrame(scanCameraFrame);
      }
    } catch (err) {
      const error = err as Error;
      setIsCameraActive(false);
      setErrorMessage(`Kamera erişimi sağlanamadı: ${error.message}. Tarayıcı izinlerini kontrol edin.`);
    }
  };

  // Continuous Camera Frame Scanner loop
  const scanCameraFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video && video.readyState === video.HAVE_ENOUGH_DATA && canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);

        if (code && code.data) {
          setScannedResult(code.data);
          navigator.vibrate?.(100);
          stopCamera();
          return;
        }
      }
    }

    animationFrameId.current = requestAnimationFrame(scanCameraFrame);
  };

  // Copy result text
  const handleCopyResult = async () => {
    if (!scannedResult) return;
    try {
      await navigator.clipboard.writeText(scannedResult);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const detectedWifi = scannedResult ? parseWifi(scannedResult) : null;
  const isLink = scannedResult ? isUrl(scannedResult) : false;

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto">
      {/* ─── Mode Switcher ─── */}
      <div className="flex items-center justify-center p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] max-w-md mx-auto w-full">
        <button
          onClick={() => {
            stopCamera();
            setScanMethod('file');
            setErrorMessage(null);
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
            scanMethod === 'file'
              ? 'bg-violet-600 text-white shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <Upload size={14} />
          <span>Görsel Yükle</span>
        </button>

        <button
          onClick={() => {
            setScanMethod('camera');
            setErrorMessage(null);
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
            scanMethod === 'camera'
              ? 'bg-violet-600 text-white shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <Camera size={14} />
          <span>Kamera ile Tara</span>
        </button>
      </div>

      {/* ─── Error Notification ─── */}
      {errorMessage && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs sm:text-sm animate-fade-in">
          <AlertCircle size={18} className="shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ─── Scanner Body ─── */}
      {scanMethod === 'file' ? (
        /* File Upload Box */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed cursor-pointer transition-all text-center min-h-[260px] ${
            isDragging
              ? 'border-violet-500 bg-violet-950/20 shadow-xl'
              : 'border-[var(--border-subtle)] hover:border-violet-500/40 bg-[var(--bg-card)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const files = e.target.files;
              if (files && files.length > 0) {
                handleImageFile(files[0]);
              }
            }}
          />

          {imagePreview ? (
            <div className="flex flex-col items-center gap-3">
              <img
                src={imagePreview}
                alt="Taranan Görsel"
                className="max-h-48 rounded-xl object-contain border border-white/10 shadow-lg"
              />
              <span className="text-xs text-[var(--text-muted)]">
                Farklı bir görsel seçmek için tıklayın
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-14 h-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-2">
                <FileUp size={28} />
              </div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                QR kod görselini buraya sürükleyin veya seçin
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                PNG, JPG, WebP veya GIF formatları desteklenir.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Camera Live View */
        <div className="relative rounded-2xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col items-center justify-center min-h-[340px] p-4 shadow-xl">
          <canvas ref={canvasRef} className="hidden" />

          {isCameraActive ? (
            <div className="relative w-full max-w-md aspect-square rounded-2xl overflow-hidden bg-black flex items-center justify-center">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
              />

              {/* Laser Scan Guide Frame */}
              <div className="absolute inset-8 border-2 border-violet-400/80 rounded-2xl pointer-events-none flex flex-col justify-between p-2 shadow-[0_0_20px_rgba(139,92,246,0.3)]">
                {/* Corner markers */}
                <div className="w-full flex justify-between">
                  <div className="w-4 h-4 border-t-2 border-l-2 border-violet-400" />
                  <div className="w-4 h-4 border-t-2 border-r-2 border-violet-400" />
                </div>

                {/* Animated Scanline */}
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-violet-400 to-transparent animate-pulse" />

                <div className="w-full flex justify-between">
                  <div className="w-4 h-4 border-b-2 border-l-2 border-violet-400" />
                  <div className="w-4 h-4 border-b-2 border-r-2 border-violet-400" />
                </div>
              </div>

              {/* Stop camera button overlay */}
              <button
                onClick={stopCamera}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 btn-ghost text-xs bg-black/60 backdrop-blur-md px-3 py-1.5"
              >
                <CameraOff size={14} />
                <span>Kamerayı Kapat</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                <Camera size={28} />
              </div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Canlı Kamera Taraması
              </p>
              <p className="text-xs text-[var(--text-muted)] max-w-sm">
                Web kameranızı kullanarak cihazınızın önünde tutulan QR kodları anında okuyabilirsiniz.
              </p>
              <button
                onClick={startCamera}
                className="btn-accent text-xs px-5 py-2.5 mt-2"
              >
                <Camera size={15} />
                <span>Kamerayı Başlat</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─── Decoded Result Card ─── */}
      {scannedResult && (
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-emerald-500/30 shadow-2xl flex flex-col gap-4 animate-slide-up">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Sparkles size={14} />
              QR Kod Başarıyla Çözüldü
            </span>
            <button
              onClick={() => {
                setScannedResult(null);
                setImagePreview(null);
              }}
              className="btn-ghost text-xs px-2 py-1"
            >
              <RotateCcw size={12} />
              <span>Yeniden Tara</span>
            </button>
          </div>

          {/* Wi-Fi Details Card if detected */}
          {detectedWifi && (
            <div className="p-3.5 rounded-xl bg-violet-500/10 border border-violet-500/20 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-violet-300 font-semibold text-xs">
                <Wifi size={14} />
                <span>Wi-Fi Bağlantı Bilgisi Tespit Edildi</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[var(--text-muted)]">Ağ Adı (SSID): </span>
                  <strong className="text-white">{detectedWifi.ssid}</strong>
                </div>
                {detectedWifi.password && (
                  <div>
                    <span className="text-[var(--text-muted)]">Şifre: </span>
                    <strong className="text-emerald-300 font-mono">{detectedWifi.password}</strong>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Decoded Raw Text Box */}
          <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] font-mono text-xs sm:text-sm text-[var(--text-primary)] break-all select-text leading-relaxed">
            {scannedResult}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={handleCopyResult}
              className="btn-accent text-xs px-4 py-2"
            >
              {copied ? (
                <>
                  <Check size={14} className="text-emerald-300" />
                  <span>Kopyalandı!</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>Metni Kopyala</span>
                </>
              )}
            </button>

            {isLink && (
              <a
                href={scannedResult.startsWith('http') ? scannedResult : `https://${scannedResult}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost text-xs px-4 py-2 text-violet-300 hover:text-white"
              >
                <ExternalLink size={14} />
                <span>Bağlantıyı Aç</span>
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

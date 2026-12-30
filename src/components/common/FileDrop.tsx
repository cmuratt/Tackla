import { useRef, useState, type FC, type ReactNode } from 'react';
import { UploadCloud } from 'lucide-react';
import { isHeic, toReadableAll } from '../../config/heic';
import { t } from '../../i18n';
import { convertsHeic, useIncomingFiles } from './useIncomingFiles';

interface FileDropProps {
  accept: string;
  multiple?: boolean;
  title: string;
  hint?: string;
  buttonLabel: string;
  /** Dosya varken kullanılan ince hali */
  compact?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  /** Örnek dosya gibi ek butonlar */
  children?: ReactNode;
}

/** Dosya seçme ve sürükleyip bırakma alanı. Türü `accept` ile denetlemek kullanan aracın işidir. */
export const FileDrop: FC<FileDropProps> = ({
  accept,
  multiple = false,
  title,
  hint,
  buttonLabel,
  compact = false,
  disabled = false,
  onFiles,
  children,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOver, setIsOver] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const isLocked = disabled || isOpening;
  useIncomingFiles({ accept, multiple, disabled, onFiles });

  const emit = async (list: FileList | null) => {
    const files = Array.from(list ?? []).slice(0, multiple ? undefined : 1);
    if (files.length === 0 || isLocked) return;
    if (!convertsHeic(accept) || !files.some(isHeic)) {
      onFiles(files);
      return;
    }
    setIsOpening(true);
    const readable = await toReadableAll(files);
    setIsOpening(false);
    onFiles(readable);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsOver(false);
        emit(e.dataTransfer.files);
      }}
      className={`rounded-xl border border-dashed text-center transition-colors ${
        isOver ? 'border-ink bg-sunken' : 'border-line-strong bg-panel'
      } ${compact ? 'flex flex-wrap items-center justify-center gap-3 px-4 py-3' : 'px-6 py-12'}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={convertsHeic(accept) ? `${accept},.heic,.heif` : accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          emit(e.target.files);
          e.target.value = '';
        }}
      />
      {!compact && <UploadCloud size={36} strokeWidth={1.5} className="mx-auto mb-3 text-muted" />}
      <p className={compact ? 'text-sm text-muted' : 'text-lg font-semibold'} role={isOpening ? 'status' : undefined}>
        {isOpening ? t('iPhone fotoğrafı açılıyor...') : title}
      </p>
      {hint && !compact && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{hint}</p>}
      <div className={`flex flex-wrap justify-center gap-3 ${compact ? '' : 'mt-5'}`}>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => inputRef.current?.click()}
          className={`${compact ? 'btn-ghost' : 'btn-accent'} text-sm disabled:opacity-50`}
        >
          {buttonLabel}
        </button>
        {children}
      </div>
    </div>
  );
};

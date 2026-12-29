import { useState, type FC } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { Notice } from '../../../components/common/Notice';
import { Slider } from '../../../components/common/Slider';
import { VideoTrim } from '../../../components/common/VideoTrim';
import { t } from '../../../i18n';
import { applyEdit, download } from './edit';
import type { Recording } from './types';
import { formatBytes, formatDuration } from './utils';

interface RecordingCardProps {
  recording: Recording;
  onDelete: () => void;
}

export const RecordingCard: FC<RecordingCardProps> = ({ recording, onDelete }) => {
  const [duration, setDuration] = useState(0);
  const [range, setRange] = useState({ start: 0, end: 0 });
  const [volume, setVolume] = useState(100);
  const [isAsking, setIsAsking] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isBusy = percent !== null;
  const isEdited = volume !== 100 || range.start > 0.01 || range.end < duration - 0.01;

  const save = async () => {
    setError(null);
    if (!isEdited) {
      download(recording.blob, recording.fileName);
      return;
    }
    setPercent(0);
    try {
      download(await applyEdit(recording, { ...range, gain: volume / 100 }, setPercent), recording.fileName);
    } catch {
      setError(t('Tarayıcı bu kaydı düzenleyemiyor.'));
    } finally {
      setPercent(null);
    }
  };

  return (
    <article className="flex flex-col gap-3">
      {error && (
        <Notice tone="bad" onClose={() => setError(null)}>
          {error}
        </Notice>
      )}
      <VideoTrim
        src={recording.url}
        audioOnly={recording.mode === 'audio'}
        gain={volume / 100}
        playSelection
        duration={duration}
        start={range.start}
        end={range.end}
        disabled={isBusy}
        onRange={(start, end) => setRange({ start, end })}
        onInfo={(info) => {
          if (duration > 0) return;
          setDuration(info.duration);
          setRange({ start: 0, end: info.duration });
        }}
        onError={() => setError(t('Kayıt oynatılamadı, yine de indirebilirsiniz.'))}
      />
      <div className="surface flex flex-col gap-4 p-4">
        {recording.hasSound && (
          <Slider
            label={t('Ses seviyesi')}
            value={volume}
            min={0}
            max={300}
            step={10}
            display={volume === 0 ? t('Sessiz') : t('%{0}', volume)}
            disabled={isBusy}
            onChange={setVolume}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {duration > 0 && `${formatDuration(duration)} · `}
            {formatBytes(recording.blob.size)}
          </p>
          {isAsking ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{t('Kayıt silinsin mi?')}</span>
              <button type="button" onClick={() => setIsAsking(false)} className="btn-ghost">
                {t('Vazgeç')}
              </button>
              <button type="button" onClick={onDelete} className="btn-ghost text-bad">
                <Trash2 size={18} />
                {t('Evet, sil')}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={isBusy} onClick={() => setIsAsking(true)} className="btn-ghost disabled:opacity-50">
                <Trash2 size={18} />
                {t('Kaydı sil')}
              </button>
              <button type="button" disabled={isBusy} onClick={save} className="btn-accent disabled:opacity-50">
                <Download size={18} />
                {isBusy ? t('Hazırlanıyor… %{0}', percent) : t('Kaydı indir')}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

import type { FC, ReactNode } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { t } from '../../i18n';

interface NoticeProps {
  tone: 'good' | 'bad';
  children: ReactNode;
  onClose?: () => void;
}

export const Notice: FC<NoticeProps> = ({ tone, children, onClose }) => {
  const Icon = tone === 'good' ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm ${
        tone === 'good' ? 'border-good/40 bg-good-soft text-good' : 'border-bad/40 bg-bad-soft text-bad'
      }`}
    >
      <Icon size={18} className="shrink-0" />
      <span className="min-w-0 flex-1 break-words">{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t('Kapat')} className="rounded-md p-1">
          <X size={16} />
        </button>
      )}
    </div>
  );
};

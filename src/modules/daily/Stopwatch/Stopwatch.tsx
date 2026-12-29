import { useState } from 'react';
import { Expand, Maximize2, Minimize2, Shrink } from 'lucide-react';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { Chronometer } from './Chronometer';
import { Countdown } from './Countdown';
import { useLargeView } from './useLargeView';

const tool = getToolById('stopwatch')!;

export default function Stopwatch() {
  const [mode, setMode] = useState<'up' | 'down'>('up');
  const { ref, isPage, isFullscreen, isLarge, togglePage, toggleFullscreen } = useLargeView();

  const panel = (isShown: boolean) =>
    `${isShown ? 'flex' : 'hidden'} flex-col items-center ${isLarge ? 'w-full flex-1 justify-center gap-[4vh]' : 'surface gap-6 p-6'}`;

  return (
    <ToolLayout tool={tool}>
      <div
        ref={ref}
        className={
          isLarge
            ? 'fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-paper p-4 sm:p-6'
            : 'mx-auto flex max-w-2xl flex-col gap-5'
        }
      >
        <div className={isLarge ? 'flex justify-end gap-2' : 'surface flex flex-wrap items-end gap-3 p-4'}>
          {!isLarge && (
            <div className="min-w-56 flex-1">
              <Segmented
                name="stopwatch-mode"
                legend={t('Mod')}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'up', label: t('Kronometre') },
                  { value: 'down', label: t('Geri sayım') },
                ]}
              />
            </div>
          )}
          {!isFullscreen && (
            <button type="button" onClick={togglePage} title={t('Sekmeler görünür kalır')} className="btn-ghost">
              {isPage ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              {isPage ? t('Küçült') : t('Sayfaya yay')}
            </button>
          )}
          {document.fullscreenEnabled && (
            <button type="button" onClick={toggleFullscreen} className="btn-ghost">
              {isFullscreen ? <Shrink size={18} /> : <Expand size={18} />}
              {isFullscreen ? t('Tam ekrandan çık') : t('Tam ekran')}
            </button>
          )}
        </div>
        {/* İkisi de bağlı kalır: mod değişince çalışan sayaç durmaz */}
        <div className={panel(mode === 'up')}>
          <Chronometer isLarge={isLarge} />
        </div>
        <div className={panel(mode === 'down')}>
          <Countdown isLarge={isLarge} />
        </div>
      </div>
    </ToolLayout>
  );
}

import { useState } from 'react';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { Chronometer } from './Chronometer';
import { Countdown } from './Countdown';

const tool = getToolById('stopwatch')!;

export default function Stopwatch() {
  const [mode, setMode] = useState<'up' | 'down'>('up');

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <div className="surface p-4">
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
        {/* İkisi de bağlı kalır: mod değişince çalışan sayaç durmaz */}
        <div className={`surface flex-col items-center gap-6 p-6 ${mode === 'up' ? 'flex' : 'hidden'}`}>
          <Chronometer />
        </div>
        <div className={`surface flex-col items-center gap-6 p-6 ${mode === 'down' ? 'flex' : 'hidden'}`}>
          <Countdown />
        </div>
      </div>
    </ToolLayout>
  );
}

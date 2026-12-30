import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, FileText } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { isEnglish, t } from '../../../i18n';
import { ensureIsolation } from '../../../office/isolation';
import { appendLines, audibleRest, downloadText, formatTime, openSpeech, toSrt, toText, toTimedText } from './speech';
import type { Line, SpeechLanguage, WorkerRequest, WorkerResponse } from './types';

const tool = getToolById('audio-to-text')!;

export default function AudioToText() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useRemembered<SpeechLanguage>('speech-lang', isEnglish() ? 'english' : 'turkish');
  const [status, setStatus] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState('');
  const [isTimed, setIsTimed] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const worker = useRef<Worker | null>(null);
  const run = useRef(0);

  const stopWorker = () => {
    run.current++;
    worker.current?.terminate();
    worker.current = null;
  };
  useEffect(() => {
    // Yalıtılmış sayfada model birden çok çekirdek kullanır
    void ensureIsolation();
    return stopWorker;
  }, []);

  const languages: { value: SpeechLanguage; label: string }[] = [
    { value: 'turkish', label: t('Türkçe') },
    { value: 'english', label: t('İngilizce') },
    { value: 'german', label: t('Almanca') },
    { value: 'french', label: t('Fransızca') },
    { value: 'spanish', label: t('İspanyolca') },
    { value: 'italian', label: t('İtalyanca') },
    { value: 'russian', label: t('Rusça') },
    { value: 'arabic', label: t('Arapça') },
  ];

  const isBusy = status !== null;

  const show = (next: Line[], timed: boolean) => setText(timed ? toTimedText(next) : toText(next));

  const reset = () => {
    setLines([]);
    setText('');
    setIsDone(false);
    setError(null);
  };

  /** Worker'a bir iş verir ve onun yanıtını bekler */
  const ask = (request: WorkerRequest) =>
    new Promise<Line[]>((resolve, reject) => {
      const current = worker.current;
      if (!current) return;
      current.onerror = () => reject(new Error(t('Konuşma modeli açılamadı. Bağlantınızı denetleyip yeniden deneyin.')));
      current.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
        if (data.type === 'downloaded') setStatus(t('Model indiriliyor: %{0}', data.percent));
        else if (data.type === 'ready') resolve([]);
        else if (data.type === 'lines') resolve(data.lines);
        else reject(new Error(data.message));
      };
      current.postMessage(request, 'audio' in request ? [request.audio.buffer] : []);
    });

  const start = async () => {
    if (!file) return;
    reset();
    const id = ++run.current;
    const isStale = () => run.current !== id;
    setStatus(t('Ses okunuyor'));
    let speech: Awaited<ReturnType<typeof openSpeech>> | null = null;
    try {
      speech = await openSpeech(file);
      if (isStale()) return;
      if (!worker.current) {
        setStatus(t('Model hazırlanıyor'));
        worker.current = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
        try {
          await ask({ type: 'load', baseUrl: `${import.meta.env.BASE_URL}models/` });
        } catch (err) {
          console.warn('Model açılamadı', err);
          worker.current?.terminate();
          worker.current = null;
          throw new Error(t('Konuşma modeli açılamadı. Bağlantınızı denetleyip yeniden deneyin.'), { cause: err });
        }
      }
      const total = formatTime(speech.duration);
      setStatus(t('Dinleniyor: {0} / {1}', formatTime(0), total));
      let all: Line[] = [];
      for await (const { start: from, end, audio } of speech.windows()) {
        if (isStale()) return;
        if (audio) {
          // Model parçanın sonuna varmadan susabilir; kalan yer yeniden dinletilir
          for (let rest: Float32Array | null = audio, offset = from; rest; ) {
            const heard: Float32Array = rest;
            const found = await ask({ type: 'transcribe', id, audio: heard.slice(), language });
            if (isStale()) return;
            all = appendLines(all, found.map((line) => ({ ...line, start: line.start + offset, end: line.end + offset })));
            setLines(all);
            show(all, isTimed);
            const reached = found[found.length - 1]?.end ?? 0;
            rest = reached > 1 ? audibleRest(heard, reached) : null;
            offset += reached;
          }
        }
        setStatus(t('Dinleniyor: {0} / {1}', formatTime(end), total));
      }
      setIsDone(true);
      if (all.length === 0) setError(t('Bu kayıtta konuşma bulunamadı.'));
    } catch (err) {
      if (!isStale()) setError((err as Error).message);
    } finally {
      speech?.close();
      if (!isStale()) setStatus(null);
    }
  };

  const cancel = () => {
    stopWorker();
    setStatus(null);
    setIsDone(lines.length > 0);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 1500);
    } catch {
      setError(t('Kopyalanamadı. Metni seçip Ctrl+C ile kopyalayın.'));
    }
  };

  const base = file?.name.replace(/\.[^.]+$/, '') ?? '';

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.opus,.flac,.aac,.mp4,.mov,.mkv,.webm"
          compact={file !== null}
          disabled={isBusy}
          title={file ? file.name : t('Ses veya video dosyasını buraya sürükleyin')}
          hint={t('Ders, toplantı veya sesli mesaj. Kayıt cihazınızdan çıkmaz.')}
          buttonLabel={file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={([next]) => {
            setFile(next);
            reset();
          }}
        />

        {file && (
          <div className="surface flex flex-col gap-4 p-5">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {t('Konuşulan dil')}
              <select
                value={language}
                disabled={isBusy}
                onChange={(e) => setLanguage(e.target.value as SpeechLanguage)}
                className="input-base font-normal"
              >
                {languages.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {isBusy ? (
              <button type="button" onClick={cancel} className="btn-ghost justify-center py-3">
                <span role="status" className="tabular-nums">
                  {status}
                </span>
                · {t('Durdur')}
              </button>
            ) : (
              <button type="button" onClick={start} className="btn-accent justify-center py-3">
                <FileText size={18} />
                {t('Yazıya çevir')}
              </button>
            )}
            <p className="text-sm text-muted">
              {t('İlk kullanımda yaklaşık 250 MB model iner, sonra yeniden inmez. Kelime hataları olabilir, metni gözden geçirin.')}{' '}
              {t('Uzun kayıtlar dakikalar sürebilir, sekmeyi açık tutun.')}
            </p>
          </div>
        )}

        {lines.length > 0 && (
          <div className="surface flex flex-col gap-3 p-5">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isTimed}
                onChange={(e) => {
                  setIsTimed(e.target.checked);
                  show(lines, e.target.checked);
                }}
                className="size-4 accent-ink"
              />
              {t('Zamanları göster')}
            </label>
            <textarea
              aria-label={t('Yazıya çevrilen metin')}
              value={text}
              readOnly={!isDone}
              onChange={(e) => setText(e.target.value)}
              className="input-base min-h-72 leading-relaxed"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={copy} className="btn-accent text-sm">
                {isCopied ? <Check size={16} /> : <Copy size={16} />}
                {isCopied ? t('Kopyalandı') : t('Kopyala')}
              </button>
              <button type="button" onClick={() => downloadText(text, `${base}.txt`)} className="btn-ghost text-sm">
                <Download size={16} />
                {t('Metin (TXT)')}
              </button>
              <button type="button" onClick={() => downloadText(toSrt(lines), `${base}.srt`)} className="btn-ghost text-sm">
                <Download size={16} />
                {t('Altyazı (SRT)')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}

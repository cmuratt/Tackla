import { locale } from '../i18n';
import { isIsolated } from './isolation';

const VERSION = '2.7.2-2';
const CACHE = `tackla-office-${VERSION}`;
/** Sıkıştırılmış toplam indirme, yüzde hesabı için */
const DOWNLOAD_BYTES = 66_000_000;

/** Motor yanıt vermezse yedek dönüştürücüye geçilir */
const TIME_LIMIT = 180_000;

export type EngineStep = 'download' | 'start' | 'open' | 'save';

export interface EngineJob {
  file: Uint8Array;
  extension: string;
  /** Eski .xls önce .xlsx'e çevrilip sayfa düzeni orada ayarlanır */
  format?: 'pdf' | 'xlsx';
  /** LibreOffice dışa aktarma seçenekleri (JSON) */
  options?: Record<string, { type: string; value: string }>;
  fonts?: Uint8Array[];
  onStep: (step: EngineStep, percent: number) => void;
}

/** Yeniden denemek aynı süreyi bir daha bekletir */
class TimeLimitError extends Error {}

/** Dosya açılamadıysa motorun değil belgenin sorunudur, yedek yol denenmez */
export class UnreadableFileError extends Error {}

const url = (name: string) => `${import.meta.env.BASE_URL}office/${name}`;

async function fetchCached(name: string): Promise<Response> {
  // Tarayıcının kendi önbelleği bu boyutu her zaman saklamaz
  const cache = await caches.open(CACHE).catch(() => null);
  const hit = await cache?.match(url(name));
  if (hit) return hit;
  const response = await fetch(url(name));
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  if (!cache) return response;
  const [forCache, forUse] = response.body.tee();
  cache.put(url(name), new Response(forCache)).catch(() => undefined);
  return new Response(forUse);
}

async function unpack(name: string, onBytes: (count: number) => void): Promise<ArrayBuffer> {
  const response = await fetchCached(name);
  const counter = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      onBytes(chunk.length);
      controller.enqueue(chunk);
    },
  });
  const stream = response.body!.pipeThrough(counter).pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

type Reply = { isReady?: true; step?: EngineStep; error?: string; result?: Uint8Array<ArrayBuffer> };

/** Açılıp derlenmiş dosyalar; yazı tipi değişip motor yeniden kurulunca tekrar inmesin */
let files: Promise<[WebAssembly.Module, ArrayBuffer]> | undefined;
/** Motor yüzlerce MB bellek tutar: dosyalar arasında açık kalır, araçtan çıkınca kapatılır */
let engine: { worker: Worker; hasFonts: boolean } | undefined;

function loadFiles(onPercent: (percent: number) => void) {
  let received = 0;
  const count = (bytes: number) => {
    received += bytes;
    onPercent(Math.min(99, Math.round((received / DOWNLOAD_BYTES) * 100)));
  };
  files ??= Promise.all([unpack('soffice.wasm.bin', count).then((bytes) => WebAssembly.compile(bytes)), unpack('soffice.data.bin', count)]).catch((err) => {
    files = undefined;
    // Yarım inmiş dosya önbellekte kaldıysa her denemede aynı hatayı verir
    caches.delete(CACHE).catch(() => undefined);
    throw err;
  });
  return files;
}

/** Eski sürümlerin onlarca megabaytı diskte kalmasın */
async function dropOldCaches() {
  for (const name of await caches.keys()) {
    if (name.startsWith('tackla-office-') && name !== CACHE) await caches.delete(name);
  }
}

export const canUseEngine = () => isIsolated() && typeof DecompressionStream !== 'undefined';

export function closeEngine() {
  engine?.worker.terminate();
  engine = undefined;
}

function ask(worker: Worker, message: object, onStep: EngineJob['onStep']): Promise<Reply> {
  return new Promise((resolve, reject) => {
    let isOpening = false;
    const timer = window.setTimeout(() => reject(new TimeLimitError('timeout')), TIME_LIMIT);
    const stop = () => clearTimeout(timer);
    worker.onerror = (event) => {
      stop();
      reject(new Error(event.message || 'worker'));
    };
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.step) {
        isOpening = data.step === 'open';
        onStep(data.step, 0);
        return;
      }
      stop();
      if (!data.error) resolve(data);
      else reject(isOpening && data.error === 'load' ? new UnreadableFileError('load') : new Error(data.error));
    };
    worker.postMessage(message);
  });
}

async function openEngine(fonts: Uint8Array[], onStep: EngineJob['onStep']): Promise<Worker> {
  // Yazı tipleri yalnızca açılışta okunur, belgeye göre değiştikleri için motor yeniden kurulur
  if (engine && !engine.hasFonts && fonts.length === 0) return engine.worker;
  closeEngine();
  onStep('download', 0);
  const [wasm, data] = await loadFiles((percent) => onStep('download', percent));
  dropOldCaches().catch(() => undefined);
  onStep('start', 0);
  const worker = new Worker(url('convert.js'));
  engine = { worker, hasFonts: fonts.length > 0 };
  await ask(worker, { wasm, data, fonts }, onStep);
  return worker;
}

/** Motor geçici bir nedenle (bellek, yarım inen dosya) takılabilir; temiz bir motorla bir kez daha denenir */
export async function convertOffice(job: EngineJob): Promise<Blob> {
  try {
    return await convertOnce(job);
  } catch (err) {
    if (err instanceof UnreadableFileError || err instanceof TimeLimitError) throw err;
    console.warn('Office dönüştürücüsü yeniden başlatılıyor', err);
    return convertOnce(job);
  }
}

async function convertOnce({
  file,
  extension,
  format = 'pdf',
  options = {},
  fonts = [],
  onStep,
}: EngineJob): Promise<Blob> {
  try {
    const worker = await openEngine(fonts, onStep);
    const { result } = await ask(
      worker,
      {
        file,
        extension,
        format,
        language: locale(),
        options: Object.keys(options).length > 0 ? JSON.stringify(options) : '',
      },
      onStep
    );
    if (!result) throw new Error('empty');
    return new Blob([result], { type: format === 'pdf' ? 'application/pdf' : 'application/octet-stream' });
  } catch (err) {
    closeEngine(); // Yarım kalan motor güvenilir değildir
    throw err;
  }
}

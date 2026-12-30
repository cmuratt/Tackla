import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import ortModule from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import ortBinary from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import type { Line, WorkerRequest, WorkerResponse } from './types';

const reply = (message: WorkerResponse) => self.postMessage(message);

/** GitHub 100 MB'tan büyük dosya almaz; bu dosya depoda parçalar halinde durur */
const SPLIT_FILE = 'decoder_model_merged_quantized.onnx';
const PARTS = 2;
const CACHE = 'tackla-whisper-small-1';
/** İki model dosyasının toplamı, bayt */
const MODEL_SIZE = 249_000_000;

let received = 0;

/** Büyük dosyalar tarayıcının kendi önbelleğine sığmayabilir, bu yüzden ayrıca saklanır */
async function fetchStored(url: string): Promise<Response> {
  const cache = await caches.open(CACHE).catch(() => null);
  const stored = await cache?.match(url);
  if (stored) return stored;
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      received += chunk.length;
      reply({ type: 'downloaded', percent: Math.min(99, Math.round((received / MODEL_SIZE) * 100)) });
      controller.enqueue(chunk);
    },
  });
  const blob = await new Response(response.body.pipeThrough(counter)).blob();
  // Yer yoksa model yine çalışır, yalnızca bir dahaki sefere yeniden iner
  await cache?.put(url, new Response(blob)).catch(() => undefined);
  return new Response(blob);
}

async function fetchModel(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.endsWith('.onnx')) return fetch(input, init);
  const urls = url.endsWith(SPLIT_FILE) ? Array.from({ length: PARTS }, (_, part) => `${url}.${part}`) : [url];
  const blobs: Blob[] = [];
  for (const part of urls) blobs.push(await (await fetchStored(part)).blob());
  const whole = new Blob(blobs);
  return new Response(whole, { headers: { 'content-length': String(whole.size) } });
}

async function load(baseUrl: string): Promise<AutomaticSpeechRecognitionPipeline> {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = baseUrl;
  env.useBrowserCache = false;
  env.useWasmCache = false;
  env.fetch = fetchModel;
  const { wasm } = env.backends.onnx;
  if (wasm) {
    // Verilmezse kütüphane bu dosyaları CDN'den çeker
    wasm.wasmPaths = { mjs: ortModule, wasm: ortBinary };
    // Sayfa yalıtılmamışsa paylaşımlı bellek yoktur, tek çekirdekle çalışır
    wasm.numThreads = self.crossOriginIsolated ? Math.min(6, Math.ceil(navigator.hardwareConcurrency / 2)) : 1;
  }
  // 4 bitlik kodlayıcı daha küçük ama Türkçede hatayı iki katına çıkarıyor; ekran kartı da 8 bitte daha yavaş
  return pipeline('automatic-speech-recognition', 'whisper-small', {
    dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    device: 'wasm',
  });
}

let model: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

async function transcribe({ id, audio, language }: Extract<WorkerRequest, { type: 'transcribe' }>) {
  if (!model) return;
  const length = audio.length / 16_000;
  const result = await (await model)(audio, { language, task: 'transcribe', return_timestamps: true });
  const output = Array.isArray(result) ? result[0] : result;
  const lines = (output.chunks ?? [{ timestamp: [0, length] as [number, number], text: output.text }])
    .map(({ timestamp: [start, end], text }: { timestamp: [number, number | null]; text: string }): Line => {
      const from = Math.min(start, length);
      return { start: from, end: Math.min(length, Math.max(from, end ?? length)), text: text.trim() };
    })
    .filter(({ text }: Line) => text !== '');
  reply({ type: 'lines', id, lines });
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    if (data.type === 'load') {
      model = load(data.baseUrl);
      await model;
      reply({ type: 'ready' });
    } else await transcribe(data);
  } catch (err) {
    reply({ type: 'error', message: (err as Error).message });
  }
};

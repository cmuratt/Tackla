import type { InferenceSession, Tensor } from 'onnxruntime-web';

export type ModelName = 'object' | 'person';

export interface MatteRequest {
  model: ModelName;
  modelUrl: string;
  /** NCHW */
  pixels: Float32Array;
  width: number;
  height: number;
}

export type MatteResponse = { alpha: Float32Array } | { error: string } | { downloaded: number };

interface Engine {
  session: InferenceSession;
  createTensor: (data: Float32Array, dims: number[]) => Tensor;
}

const reply = (message: MatteResponse) => self.postMessage(message);

async function download(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  const total = Number(response.headers.get('content-length')) || 0;
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    if (total) reply({ downloaded: Math.min(100, Math.round((size / total) * 100)) });
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

async function onCpu(bytes: Uint8Array): Promise<Engine> {
  const ort = await import('onnxruntime-web/wasm');
  // GitHub Pages çok iş parçacığı için gereken başlıkları göndermiyor
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
  return { session, createTensor: (data, dims) => new ort.Tensor('float32', data, dims) };
}

async function onGpu(bytes: Uint8Array): Promise<Engine | null> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu || !(await gpu.requestAdapter().catch(() => null))) return null;
  try {
    const ort = await import('onnxruntime-web/webgpu');
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(bytes, { executionProviders: ['webgpu'] });
    return { session, createTensor: (data, dims) => new ort.Tensor('float32', data, dims) };
  } catch (err) {
    console.warn('WebGPU kullanılamadı', err);
    return null;
  }
}

async function infer({ session, createTensor }: Engine, { pixels, width, height }: MatteRequest) {
  const input = createTensor(pixels, [1, 3, height, width]);
  const output = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
  const alpha = (await output.getData()) as Float32Array;
  output.dispose();
  return alpha;
}

const files = new Map<ModelName, Promise<Uint8Array>>();
const engines = new Map<ModelName, Promise<Engine>>();

self.onmessage = async ({ data }: MessageEvent<MatteRequest>) => {
  const { model } = data;
  try {
    if (!files.has(model)) files.set(model, download(data.modelUrl));
    const bytes = await files.get(model)!;
    if (!engines.has(model)) {
      // Küçük kişi modeli işlemcide de hızlıdır, ekran kartına yalnızca büyük model gider
      engines.set(model, (async () => (model === 'object' ? await onGpu(bytes) : null) ?? (await onCpu(bytes)))());
    }
    try {
      reply({ alpha: await infer(await engines.get(model)!, data) });
    } catch (err) {
      if (model !== 'object') throw err;
      console.warn('İşlemciyle yeniden deneniyor', err); // Ekran kartının belleği yetmemiş olabilir
      engines.set(model, onCpu(bytes));
      reply({ alpha: await infer(await engines.get(model)!, data) });
    }
  } catch (err) {
    files.delete(model);
    engines.delete(model);
    reply({ error: String(err) });
  }
};

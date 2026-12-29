import type { InferenceSession, Tensor } from 'onnxruntime-web';

export interface TileRequest {
  modelUrl: string;
  /** NCHW, 0 ile 1 arası */
  pixels: Float32Array;
  width: number;
  height: number;
}

export type TileResponse = { pixels: Float32Array } | { error: string };

interface Engine {
  session: InferenceSession;
  createTensor: (data: Float32Array, dims: number[]) => Tensor;
}

async function start(modelUrl: string): Promise<Engine> {
  // Ekran kartı onlarca kat hızlıdır; yoksa ya da açılmazsa işlemciye düşülür
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (gpu && (await gpu.requestAdapter().catch(() => null))) {
    try {
      const ort = await import('onnxruntime-web/webgpu');
      ort.env.wasm.numThreads = 1;
      const session = await ort.InferenceSession.create(modelUrl, { executionProviders: ['webgpu'] });
      return { session, createTensor: (data, dims) => new ort.Tensor('float32', data, dims) };
    } catch (err) {
      console.warn('WebGPU kullanılamadı', err);
    }
  }
  const ort = await import('onnxruntime-web/wasm');
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(modelUrl, { executionProviders: ['wasm'] });
  return { session, createTensor: (data, dims) => new ort.Tensor('float32', data, dims) };
}

let engine: Promise<Engine> | undefined;

self.onmessage = async ({ data }: MessageEvent<TileRequest>) => {
  const reply = (message: TileResponse) => self.postMessage(message);
  try {
    engine ??= start(data.modelUrl);
    const { session, createTensor } = await engine;
    const input = createTensor(data.pixels, [1, 3, data.height, data.width]);
    const output = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
    const pixels = (await output.getData()) as Float32Array;
    reply({ pixels });
    output.dispose();
  } catch (err) {
    engine = undefined;
    reply({ error: String(err) });
  }
};

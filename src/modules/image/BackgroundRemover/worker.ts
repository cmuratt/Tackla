import * as ort from 'onnxruntime-web/wasm';

export interface MatteRequest {
  modelUrl: string;
  /** NCHW, -1 ile 1 arası */
  pixels: Float32Array;
  width: number;
  height: number;
}

export type MatteResponse = { alpha: Float32Array } | { error: string };

// GitHub Pages çok iş parçacığı için gereken başlıkları göndermiyor
ort.env.wasm.numThreads = 1;

let session: Promise<ort.InferenceSession> | undefined;

self.onmessage = async ({ data }: MessageEvent<MatteRequest>) => {
  const reply = (message: MatteResponse) => self.postMessage(message);
  try {
    session ??= ort.InferenceSession.create(data.modelUrl, { executionProviders: ['wasm'] });
    const model = await session;
    const input = new ort.Tensor('float32', data.pixels, [1, 3, data.height, data.width]);
    const output = await model.run({ [model.inputNames[0]]: input });
    reply({ alpha: (await output[model.outputNames[0]].getData()) as Float32Array });
  } catch (err) {
    session = undefined;
    reply({ error: String(err) });
  }
};

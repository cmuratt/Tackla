import * as ort from 'onnxruntime-web/wasm';

export interface FillRequest {
  modelUrl: string;
  /** NCHW, 0-255 */
  pixels: Uint8Array;
  /** 0: doldurulacak, 255: kalacak */
  mask: Uint8Array;
  width: number;
  height: number;
}

export type FillResponse = { pixels: Uint8Array } | { error: string };

ort.env.wasm.numThreads = 1;

let session: Promise<ort.InferenceSession> | undefined;

self.onmessage = async ({ data }: MessageEvent<FillRequest>) => {
  const reply = (message: FillResponse) => self.postMessage(message);
  try {
    session ??= ort.InferenceSession.create(data.modelUrl, { executionProviders: ['wasm'] });
    const model = await session;
    const output = await model.run({
      image: new ort.Tensor('uint8', data.pixels, [1, 3, data.height, data.width]),
      mask: new ort.Tensor('uint8', data.mask, [1, 1, data.height, data.width]),
    });
    reply({ pixels: (await output[model.outputNames[0]].getData()) as Uint8Array });
  } catch (err) {
    session = undefined;
    reply({ error: String(err) });
  }
};

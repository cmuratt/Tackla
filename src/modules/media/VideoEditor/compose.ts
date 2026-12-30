import type * as Media from 'mediabunny';
import { t } from '../../../i18n';
import { Stretcher } from './stretch';
import type { Clip, Rotation } from './types';

const RATE = 48_000;
/** Ses bu uzunlukta parçalar halinde kodlayıcıya verilir */
const CHUNK = 4_800;
/** Hızlandırılan videoda bundan sık gelen kareler atlanır */
const MIN_FRAME = 1 / 62;

interface ComposeOptions {
  width: number;
  height: number;
  bitrate: number;
  audioBitrate: number;
  speed: number;
  mute: boolean;
  isCancelled: () => boolean;
  /** İptalde çalışan kodlayıcıyı kapatabilmek için */
  onOutput: (output: Media.Output) => void;
  onProgress: (percent: number) => void;
}

const lengthOf = (clip: Clip, speed: number) => (clip.end - clip.start) / speed;

/** Kaç kanal olursa olsun iki kanala indirir; 5.1'de konuşma orta kanaldadır */
function toStereo(sample: Media.AudioSample): [Float32Array, Float32Array] {
  const plane = (planeIndex: number) => {
    const data = new Float32Array(sample.numberOfFrames);
    sample.copyTo(data, { planeIndex, format: 'f32-planar' });
    return data;
  };
  const left = plane(0);
  if (sample.numberOfChannels === 1) return [left, left];
  const right = plane(1);
  if (sample.numberOfChannels < 5) return [left, right];
  const [center, backLeft, backRight] = [plane(2), plane(4), plane(sample.numberOfChannels > 5 ? 5 : 4)];
  for (let i = 0; i < left.length; i++) {
    left[i] = (left[i] + 0.7 * center[i] + 0.7 * backLeft[i]) / 2.4;
    right[i] = (right[i] + 0.7 * center[i] + 0.7 * backRight[i]) / 2.4;
  }
  return [left, right];
}

/** Parça sınırlarında tıklama olmasın diye konumu taşıyan örnekleme hızı çevirici */
function createResampler(from: number) {
  const step = from / RATE;
  let kept: [Float32Array, Float32Array] = [new Float32Array(1), new Float32Array(1)];
  let position = 1;
  return (planes: [Float32Array, Float32Array]): [Float32Array, Float32Array] => {
    if (from === RATE) return planes;
    const sources = planes.map((plane, channel) => {
      const joined = new Float32Array(kept[channel].length + plane.length);
      joined.set(kept[channel]);
      joined.set(plane, kept[channel].length);
      return joined;
    });
    const available = sources[0].length;
    const count = Math.max(0, Math.floor((available - 3 - position) / step) + 1);
    const output = sources.map((source) => {
      const result = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const at = position + i * step;
        const k = Math.floor(at);
        const f = at - k;
        const [a, b, c, d] = [source[k - 1], source[k], source[k + 1], source[k + 2]];
        result[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
      }
      return result;
    }) as [Float32Array, Float32Array];
    position += count * step;
    const drop = Math.min(available, Math.max(0, Math.floor(position) - 1));
    position -= drop;
    kept = [sources[0].slice(drop), sources[1].slice(drop)];
    return output;
  };
}

/** Klipleri art arda dizip tek MP4 yapar; hız ve dönüş kareye ve sese burada uygulanır. */
export async function composeVideo(clips: Clip[], options: ComposeOptions): Promise<Blob> {
  const { width, height, speed } = options;
  const media = await import('mediabunny');
  const inputs = clips.map(
    ({ file }) => new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) })
  );
  const target = new media.BufferTarget();
  const output = new media.Output({ format: new media.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  options.onOutput(output);

  try {
    const tracks: { video: Media.InputVideoTrack; audio: Media.InputAudioTrack | null }[] = [];
    for (const input of inputs) {
      const video = await input.getPrimaryVideoTrack();
      const audio = options.mute ? null : await input.getPrimaryAudioTrack();
      if (!video || !(await video.canDecode())) throw new Error(t('Tarayıcı bu videoyu dönüştüremiyor.'));
      tracks.push({ video, audio: audio && (await audio.canDecode()) ? audio : null });
    }
    const videoCodec = await media.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], {
      width,
      height,
      bitrate: options.bitrate,
    });
    if (!videoCodec) throw new Error(t('Tarayıcı bu videoyu dönüştüremiyor.'));

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error(t('Tarayıcı bu videoyu dönüştüremiyor.'));
    const videoSource = new media.CanvasSource(canvas, { codec: videoCodec, bitrate: options.bitrate });
    output.addVideoTrack(videoSource);

    let audioSource: Media.AudioSampleSource | null = null;
    if (tracks.some(({ audio }) => audio)) {
      const codec = await media.getFirstEncodableAudioCodec(['aac', 'opus', 'mp3'], {
        numberOfChannels: 2,
        sampleRate: RATE,
        bitrate: options.audioBitrate,
      });
      if (codec) {
        audioSource = new media.AudioSampleSource({ codec, bitrate: options.audioBitrate });
        output.addAudioTrack(audioSource);
      }
    }
    await output.start();

    const total = clips.reduce((sum, clip) => sum + lengthOf(clip, speed), 0);

    const writeVideo = async () => {
      let offset = 0;
      for (const [index, clip] of clips.entries()) {
        const { video } = tracks[index];
        const length = lengthOf(clip, speed);
        const sink = new media.CanvasSink(video, {
          width,
          height,
          fit: 'contain',
          rotation: (((await video.getRotation()) + clip.rotation) % 360) as Rotation,
          poolSize: 2,
        });
        let last = -Infinity;
        for await (const frame of sink.canvases(clip.start, clip.end)) {
          if (options.isCancelled()) return;
          // Kesim noktası karenin ortasına denk gelebilir, ilk kare hep klibin başında durur
          const at = last === -Infinity ? 0 : Math.max(0, frame.timestamp - clip.start) / speed;
          if (at - last < MIN_FRAME || at >= length) continue;
          last = at;
          ctx.drawImage(frame.canvas, 0, 0);
          await videoSource.add(offset + at, Math.min(length - at, Math.max(MIN_FRAME, frame.duration / speed)));
          options.onProgress(Math.min(99, Math.round(((offset + at) / total) * 100)));
        }
        offset += length;
      }
      videoSource.close();
    };

    const writeAudio = async (source: Media.AudioSampleSource) => {
      let written = 0;
      let offset = 0;
      const write = async (left: Float32Array, right: Float32Array) => {
        for (let at = 0; at < left.length; at += CHUNK) {
          const count = Math.min(CHUNK, left.length - at);
          const data = new Float32Array(count * 2);
          data.set(left.subarray(at, at + count));
          data.set(right.subarray(at, at + count), count);
          const sample = new media.AudioSample({
            data,
            format: 'f32-planar',
            numberOfChannels: 2,
            sampleRate: RATE,
            timestamp: written / RATE,
          });
          await source.add(sample);
          sample.close();
          written += count;
        }
      };

      for (const [index, clip] of clips.entries()) {
        const { audio } = tracks[index];
        offset += lengthOf(clip, speed);
        // Klip tam bu örnekte biter; ses görüntüden kaymaz
        const finish = Math.round(offset * RATE);
        if (audio) {
          const stretcher = speed === 1 ? null : new Stretcher(speed);
          const send = async (planes: [Float32Array, Float32Array], isLast = false) => {
            let ready = planes;
            if (stretcher) {
              ready = stretcher.push(...planes);
              if (isLast) {
                await write(ready[0].subarray(0, finish - written), ready[1].subarray(0, finish - written));
                ready = stretcher.flush();
              }
            }
            const room = Math.max(0, finish - written);
            await write(ready[0].subarray(0, room), ready[1].subarray(0, room));
          };
          let resample: ReturnType<typeof createResampler> | null = null;
          let expected = clip.start;
          for await (const sample of new media.AudioSampleSink(audio).samples(clip.start, clip.end)) {
            if (options.isCancelled()) {
              sample.close();
              return;
            }
            const { sampleRate, timestamp, duration } = sample;
            const planes = toStereo(sample);
            sample.close();
            resample ??= createResampler(sampleRate);
            const gap = timestamp - expected;
            if (gap > 0.01) {
              const silence = new Float32Array(Math.round(gap * RATE));
              await send([silence, silence]);
            }
            const skip = Math.max(0, Math.round(-gap * sampleRate));
            await send(resample([planes[0].subarray(skip), planes[1].subarray(skip)]));
            expected = timestamp + duration;
          }
          await send([new Float32Array(0), new Float32Array(0)], true);
        }
        while (written < finish && !options.isCancelled()) {
          const silence = new Float32Array(Math.min(RATE, finish - written));
          await write(silence, silence);
        }
      }
      source.close();
    };

    await Promise.all([writeVideo(), audioSource && writeAudio(audioSource)]);
    if (options.isCancelled()) throw new Error('cancelled');
    await output.finalize();
    if (!target.buffer) throw new Error(t('Tarayıcı bu videoyu dönüştüremiyor.'));
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel().catch(() => undefined);
    inputs.forEach((input) => input.dispose());
  }
}

import type { VideoInfo } from '../../../components/common/VideoTrim';

/** Saat yönünde */
export type Rotation = 0 | 90 | 180 | 270;

export interface Clip {
  id: number;
  file: File;
  url: string;
  info: VideoInfo;
  start: number;
  end: number;
  rotation: Rotation;
}

export interface Clip {
  id: number;
  name: string;
  buffer: AudioBuffer;
  /** Kullanılacak aralık, saniye */
  start: number;
  end: number;
}

export type AudioFormat = 'mp3' | 'wav';

export interface MixOptions {
  format: AudioFormat;
  /** Her parçanın başı ve sonu yumuşatılır */
  fade: boolean;
}

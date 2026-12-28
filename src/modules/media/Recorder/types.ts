export type RecordMode = 'screen' | 'audio';

export interface Recording {
  url: string;
  blob: Blob;
  mode: RecordMode;
  seconds: number;
  fileName: string;
}

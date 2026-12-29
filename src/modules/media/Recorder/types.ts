export type RecordMode = 'screen' | 'audio';

export interface Recording {
  url: string;
  blob: Blob;
  mode: RecordMode;
  hasSound: boolean;
  fileName: string;
}

export interface Edit {
  start: number;
  end: number;
  /** 1 = özgün ses */
  gain: number;
}

export type SpeechLanguage = 'turkish' | 'english' | 'german' | 'french' | 'spanish' | 'italian' | 'russian' | 'arabic';

/** Konuşmanın bir cümlesi, saniye */
export interface Line {
  start: number;
  end: number;
  text: string;
}

export type WorkerRequest =
  | { type: 'load'; baseUrl: string }
  | { type: 'transcribe'; id: number; audio: Float32Array; language: SpeechLanguage };

export type WorkerResponse =
  | { type: 'downloaded'; percent: number }
  | { type: 'ready' }
  | { type: 'lines'; id: number; lines: Line[] }
  | { type: 'error'; message: string };

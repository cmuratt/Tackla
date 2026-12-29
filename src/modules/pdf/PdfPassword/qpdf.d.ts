/** Paketin kendi tipleri eksik (writeFile, init), burada tamamlanır */
declare module '@neslinesli93/qpdf-wasm/dist/qpdf.js' {
  export interface Qpdf {
    callMain: (args: string[]) => number;
    FS: {
      /** Çıktı bayt bayt gelir; satır sonunda null da gelebilir */
      init: (stdin: null, stdout: (byte: number | null) => void, stderr: (byte: number | null) => void) => void;
      writeFile: (path: string, data: Uint8Array) => void;
      readFile: (path: string) => Uint8Array<ArrayBuffer>;
    };
  }
  export default function createQpdf(options: {
    locateFile: () => string;
    noInitialRun: boolean;
    preRun: ((module: Qpdf) => void)[];
  }): Promise<Qpdf>;
}

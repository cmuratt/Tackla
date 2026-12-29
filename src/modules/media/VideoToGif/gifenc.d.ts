declare module 'gifenc' {
  export type Palette = number[][];
  export function quantize(data: Uint8ClampedArray, maxColors: number): Palette;
  export function GIFEncoder(): {
    writeFrame: (
      index: Uint8Array,
      width: number,
      height: number,
      options: {
        /** Yalnızca ilk karede verilirse bütün GIF o paleti kullanır */
        palette?: Palette;
        delay: number;
        repeat?: number;
        transparent?: boolean;
        transparentIndex?: number;
        dispose?: number;
      }
    ) => void;
    finish: () => void;
    bytes: () => Uint8Array<ArrayBuffer>;
  };
}

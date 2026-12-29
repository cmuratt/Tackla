LibreOffice compiled to WebAssembly. It converts Word, Excel and PowerPoint files entirely in the browser.

- Source: https://www.npmjs.com/package/@matbee/libreoffice-converter 2.7.2 (LibreOffice, https://www.libreoffice.org), MPL-2.0
- `soffice.wasm.bin` and `soffice.data.bin` are the original files compressed with gzip. Unused fonts and galleries were removed from the data file, and a few font aliases were added.
- In `soffice.js` the thread pool size was raised from 4 to 16, because the engine freezes when it has to start a thread while loading a document.
- The initial memory was lowered from 1 GB to 256 MB (it grows when needed), in both `soffice.js` and the memory import of `soffice.wasm`.
- Bundled fonts: Carlito, Caladea, Liberation, Noto, DejaVu, OpenSymbol (SIL OFL or equivalent free licences)
- `TacklaLight.ttf` inside the data file is Carlito with its letter widths adjusted to match Calibri Light (renamed, SIL OFL)
- `convert.js` is part of Tackla

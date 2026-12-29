/*
 * LibreOffice'i çalıştıran klasik worker. Motor importScripts istediği için
 * Vite'ın modül worker'ı olarak derlenmez, olduğu gibi sunulur.
 * İlk ileti motoru açar ({ wasm, data, fonts }), sonrakiler dosya çevirir.
 */
const reply = (message, transfer) => self.postMessage(message, transfer);
const base = new URL('.', self.location.href).href;
const encoder = new TextEncoder();
let kit = 0;

async function start({ wasm, data, fonts }) {
  self.Module = {
    mainScriptUrlOrBlob: `${base}soffice.js`,
    locateFile: (path) => base + path,
    instantiateWasm: (imports, done) => {
      WebAssembly.instantiate(wasm, imports).then(
        (instance) => done(instance, wasm),
        (err) => reply({ error: `wasm: ${err.message}` })
      );
      return {};
    },
    // Belge açılırken olay döngüsü meşguldür, yeni iş parçacığı başlatılamaz: hepsi
    // baştan hazır olmalı (soffice.js'teki havuz 4'ten 16'ya çıkarıldı) ve sayıları sınırlı kalmalı
    preRun: [() => Object.assign(self.Module.ENV, { MAX_CONCURRENCY: '2' })],
    getPreloadedPackage: () => data,
    print: () => {},
    printErr: () => {},
    onAbort: (reason) => reply({ error: `abort: ${reason}` }),
  };
  importScripts(`${base}soffice.js`);
  while (!self.Module.calledRun) await new Promise((resolve) => setTimeout(resolve, 20));
  const { FS } = self.Module;
  for (const path of ['/tmp', '/tmp/in', '/tmp/out']) if (!FS.analyzePath(path).exists) FS.mkdir(path);
  // Yazı tipleri yalnızca motor açılırken taranır
  fonts.forEach((bytes, i) => FS.writeFile(`/instdir/share/fonts/truetype/local-${i}.ttf`, bytes));
  kit = withStrings(['/instdir/program'], (path) => self.Module._libreofficekit_hook(path));
  if (!kit) throw new Error('init');
}

function withStrings(texts, run) {
  const module = self.Module;
  const pointers = texts.map((text) => {
    const bytes = encoder.encode(`${text}\0`);
    const pointer = module._malloc(bytes.length);
    module.HEAPU8.set(bytes, pointer);
    return pointer;
  });
  try {
    return run(...pointers);
  } finally {
    pointers.forEach((pointer) => module._free(pointer));
  }
}

function convert({ file, extension, format, options, language }) {
  const module = self.Module;
  const { FS } = module;
  const input = `/tmp/in/belge.${extension}`;
  const output = `/tmp/out/belge.${format}`;
  let doc = 0;
  try {
    FS.writeFile(input, file);
    reply({ step: 'open' });
    doc = withStrings([`file://${input}`, `Language=${language}`], (path, opts) =>
      module._lok_documentLoadWithOptions(kit, path, opts)
    );
    if (!doc) throw new Error('load');
    reply({ step: 'save' });
    const isSaved = withStrings([`file://${output}`, format, options], (path, type, opts) =>
      module._lok_documentSaveAs(doc, path, type, opts)
    );
    if (!isSaved) throw new Error('save');
    const result = FS.readFile(output).slice();
    reply({ result }, [result.buffer]);
  } finally {
    if (doc) module._lok_documentDestroy(doc);
    for (const path of [input, output]) if (FS.analyzePath(path).exists) FS.unlink(path);
  }
}

self.onmessage = async ({ data: message }) => {
  try {
    if (message.wasm) {
      await start(message);
      reply({ isReady: true });
    } else {
      convert(message);
    }
  } catch (err) {
    reply({ error: String((err && err.message) || err) });
  }
};

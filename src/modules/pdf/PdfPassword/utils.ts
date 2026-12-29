import createQpdf, { type Qpdf } from '@neslinesli93/qpdf-wasm/dist/qpdf.js';
import wasmUrl from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url';
import { t } from '../../../i18n';
import type { Protection } from './types';

const INPUT = '/in.pdf';
const OUTPUT = '/out.pdf';

/** Her çalıştırma temiz bir qpdf ister; wasm dosyası tarayıcı önbelleğinden gelir */
async function run(data: Uint8Array, args: string[]) {
  const output: number[] = [];
  const log = (byte: number | null) => {
    if (byte) output.push(byte & 255);
  };
  let qpdf;
  // Paket print seçeneğini tanımıyor, çıktı yalnızca dosya sistemi kurulurken yakalanabiliyor
  const preRun = [(module: Qpdf) => module.FS.init(null, log, log)];
  try {
    qpdf = await createQpdf({ locateFile: () => wasmUrl, noInitialRun: true, preRun });
  } catch (err) {
    throw new Error(t('Parola aracı yüklenemedi. İnternet bağlantınızı kontrol edin.'), { cause: err });
  }
  qpdf.FS.writeFile(INPUT, data);
  const code = qpdf.callMain(args);
  return { code, text: new TextDecoder().decode(new Uint8Array(output)).trim(), read: () => qpdf.FS.readFile(OUTPUT) };
}

const toBlob = (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes], { type: 'application/pdf' });

export async function inspect(file: File): Promise<{ data: Uint8Array; protection: Protection }> {
  const data = new Uint8Array(await file.arrayBuffer());
  const head = new TextDecoder('latin1').decode(data.subarray(0, 1024));
  if (!head.includes('%PDF-')) throw new Error(t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name));
  // 0: şifreli ama parolasız açılıyor, 2: şifreli değil ya da açılamadı (nedeni yazıda)
  const { code, text } = await run(data, ['--is-encrypted', INPUT]);
  if (text.includes('invalid password')) return { data, protection: 'locked' };
  if (code !== 0 && code !== 3 && text) throw new Error(t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name));
  return { data, protection: code === 0 ? 'restricted' : 'open' };
}

export async function lock(data: Uint8Array, password: string): Promise<Blob> {
  const { code, text, read } = await run(data, [
    INPUT,
    '--encrypt',
    `--user-password=${password}`,
    `--owner-password=${password}`,
    '--bits=256',
    '--',
    OUTPUT,
  ]);
  if (code !== 0 && code !== 3) throw new Error(t('Parola konulamadı: {0}', text.split('\n')[0]));
  return toBlob(read());
}

export async function unlock(data: Uint8Array, password: string, protection: Protection): Promise<Blob> {
  if (protection === 'restricted') {
    // Kısıtlı dosya her parolayla açılır; kısıtlamayı koyan kişinin parolası aranır
    const { text } = await run(data, [`--password=${password}`, '--show-encryption', INPUT]);
    if (!text.includes('Supplied password is owner password')) throw new Error(t('Parola yanlış.'));
  }
  const { code, text, read } = await run(data, [`--password=${password}`, '--decrypt', INPUT, OUTPUT]);
  if (text.includes('invalid password')) throw new Error(t('Parola yanlış.'));
  if (code !== 0 && code !== 3) throw new Error(t('Parola kaldırılamadı: {0}', text.split('\n')[0]));
  return toBlob(read());
}

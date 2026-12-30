/**
 * Metin dosyasını doğru karakterlerle okur. Türkçe Excel ve eski programlar
 * CSV'yi UTF-8 değil Windows-1254 ile kaydeder; olduğu gibi okunursa ş, ğ, ı bozulur.
 */
export async function readText(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1254').decode(bytes);
  }
}

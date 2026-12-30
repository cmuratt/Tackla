export const isHeic = (file: File) => /\.(heic|heif)$/i.test(file.name) || /^image\/hei[cf]/.test(file.type);

/**
 * iPhone fotoğrafını (HEIC) her aracın açabileceği JPEG'e çevirir, diğer dosyalara dokunmaz.
 * Safari HEIC'i kendisi okur; diğer tarayıcılarda ~3 MB'lık çözücü yalnızca bu anda yüklenir.
 * Çözülemeyen dosya olduğu gibi döner, hatayı onu açan araç gösterir.
 */
export async function toReadable(file: File): Promise<File> {
  if (!isHeic(file)) return file;
  try {
    (await createImageBitmap(file)).close();
    return file.type ? file : new File([file], file.name, { type: 'image/heic' });
  } catch {
    // Tarayıcı HEIC bilmiyor, çözücüye geçilir
  }
  try {
    const { heicTo } = await import('heic-to');
    const decoded = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.95 });
    return new File([decoded], file.name.replace(/\.hei[cf]$/i, '.jpg'), { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/** Aynı anda çözmek belleği doldurur, fotoğraflar sırayla çevrilir */
export async function toReadableAll(files: File[]): Promise<File[]> {
  const result: File[] = [];
  for (const file of files) result.push(await toReadable(file));
  return result;
}

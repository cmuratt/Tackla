/** Bir sayfadan ötekine taşınan dosyalar. Bellekte kalır, alınınca silinir. */
let pending: File[] = [];

export function handOff(files: File[]) {
  pending = files;
}

export async function takeHandoff(): Promise<File[]> {
  const files = pending;
  pending = [];
  return files;
}

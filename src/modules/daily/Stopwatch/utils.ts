const pad = (value: number) => String(value).padStart(2, '0');

/** Büyük görünümde yazı, metin uzunluğuna göre ekranı doldurur */
export const largeText = (text: string) => ({ fontSize: `min(${Math.floor(140 / text.length)}vw, 60vh)`, lineHeight: 1 });

/** Kronometre: 1:02:03,45 */
export function formatPrecise(ms: number, separator: string): string {
  const hundredths = Math.floor(ms / 10) % 100;
  return `${formatClock(Math.floor(ms / 1000))}${separator}${pad(hundredths)}`;
}

export function formatClock(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const rest = `${pad(Math.floor((totalSeconds % 3600) / 60))}:${pad(totalSeconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

/**
 * Bitiş sesini baştan ileri bir zamana kurar. Arka plandaki sekmede
 * zamanlayıcılar yavaşlatıldığı için ses o anda çalınmaya bırakılmaz.
 */
export function scheduleAlarm(delayMs: number): AudioContext | null {
  try {
    const context = new AudioContext();
    const start = context.currentTime + delayMs / 1000;
    for (let i = 0; i < 9; i++) {
      const at = start + Math.floor(i / 3) * 1 + (i % 3) * 0.2;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.3, at + 0.01);
      gain.gain.linearRampToValueAtTime(0, at + 0.14);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.15);
    }
    return context;
  } catch {
    return null; // Ses yoksa geri sayım yine çalışır
  }
}

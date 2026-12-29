import { locale, t } from '../../../i18n';

export interface InfoGroup {
  title: string;
  rows: [label: string, value: string][];
}

const number = (value: number, digits = 0) => value.toLocaleString(locale(), { maximumFractionDigits: digits });

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${number(bytes / 1024, 1)} KB`;
  return `${number(bytes / 1024 / 1024, 1)} MB`;
}

function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return (parts[0] ? parts : parts.slice(1)).map((part) => String(part).padStart(2, '0')).join(':');
}

const formatBitrate = (bits: number) =>
  bits >= 1_000_000 ? `${number(bits / 1_000_000, 1)} Mbps` : `${number(bits / 1000)} kbps`;

function ratioName(width: number, height: number): string {
  const known: [number, string][] = [[16 / 9, '16:9'], [9 / 16, '9:16'], [4 / 3, '4:3'], [3 / 4, '3:4'], [1, '1:1'], [21 / 9, '21:9']];
  const match = known.find(([ratio]) => Math.abs(ratio - width / height) < 0.02);
  return match ? ` (${match[1]})` : '';
}

const CODECS: Record<string, string> = {
  avc: 'H.264 (AVC)', hevc: 'H.265 (HEVC)', vp8: 'VP8', vp9: 'VP9', av1: 'AV1',
  aac: 'AAC', mp3: 'MP3', opus: 'Opus', vorbis: 'Vorbis', flac: 'FLAC', ac3: 'AC-3', eac3: 'E-AC-3',
};

const codecName = (codec: string | null) =>
  codec ? (CODECS[codec] ?? (codec.startsWith('pcm') ? `PCM (${codec.slice(4)})` : codec)) : t('Bilinmiyor');

export async function readInfo(file: File): Promise<InfoGroup[]> {
  const media = await import('mediabunny');
  const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
  try {
    const format = await input.getFormat();
    const duration = await input.computeDuration();
    const groups: InfoGroup[] = [
      {
        title: t('Dosya'),
        rows: [
          [t('Biçim'), format.name],
          [t('Dosya boyutu'), formatSize(file.size)],
          [t('Süre'), formatDuration(duration)],
          ...(duration > 0 ? [[t('Toplam bit hızı'), formatBitrate((file.size * 8) / duration)] as [string, string]] : []),
        ],
      },
    ];
    for (const track of await input.getTracks()) {
      // Bütün dosyayı taramamak için ilk paketlerden ölçülür
      const stats = await track.computePacketStats(300);
      const rows: [string, string][] = [[t('Kodek'), codecName(await track.getCodec())]];
      if (track.isVideoTrack()) {
        const [width, height, rotation] = await Promise.all([
          track.getDisplayWidth(),
          track.getDisplayHeight(),
          track.getRotation(),
        ]);
        rows.push(
          [t('Çözünürlük'), `${width} x ${height}${ratioName(width, height)}`],
          [t('Kare hızı'), t('{0} kare/sn', number(stats.averagePacketRate, 2))],
          [t('Bit hızı'), formatBitrate(stats.averageBitrate)]
        );
        if (rotation) rows.push([t('Döndürme'), `${rotation}°`]);
        groups.push({ title: t('Görüntü'), rows });
      } else if (track.isAudioTrack()) {
        const channels = await track.getNumberOfChannels();
        rows.push(
          [t('Örnekleme hızı'), `${number((await track.getSampleRate()) / 1000, 1)} kHz`],
          [t('Kanal'), channels === 1 ? t('Mono') : channels === 2 ? t('Stereo') : String(channels)],
          [t('Bit hızı'), formatBitrate(stats.averageBitrate)]
        );
        groups.push({ title: t('Ses izi'), rows });
      }
    }
    return groups;
  } catch (err) {
    throw new Error(t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name), { cause: err });
  } finally {
    input.dispose();
  }
}

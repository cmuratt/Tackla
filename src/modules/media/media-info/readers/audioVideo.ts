import { t } from '../../../../i18n';
import { formatBitrate, formatDate, formatDuration, group, number, ratioName, type InfoGroup } from '../format';

const CODECS: Record<string, string> = {
  avc: 'H.264 (AVC)', hevc: 'H.265 (HEVC)', vp8: 'VP8', vp9: 'VP9', av1: 'AV1',
  aac: 'AAC', mp3: 'MP3', opus: 'Opus', vorbis: 'Vorbis', flac: 'FLAC', ac3: 'AC-3', eac3: 'E-AC-3',
};

const codecName = (codec: string | null) =>
  codec ? (CODECS[codec] ?? (codec.startsWith('pcm') ? `PCM (${codec.slice(4)})` : codec)) : t('Bilinmiyor');

/** Çözücünün tanımadığı eski biçimlerde (AVI, WMA) en azından süre tarayıcıdan alınmaya çalışılır */
async function readWithBrowser(file: File): Promise<InfoGroup[]> {
  const url = URL.createObjectURL(file);
  try {
    const media = document.createElement('video');
    media.preload = 'metadata';
    const isOpen = await new Promise<boolean>((resolve) => {
      media.onloadedmetadata = () => resolve(true);
      media.onerror = () => resolve(false);
      setTimeout(() => resolve(false), 5000);
      media.src = url;
    });
    if (!isOpen) return [];
    const { duration, videoWidth: width, videoHeight: height } = media;
    return group(t('Ses ve görüntü'), [
      [t('Süre'), Number.isFinite(duration) ? formatDuration(duration) : ''],
      [t('Çözünürlük'), width ? `${width} x ${height}${ratioName(width, height)}` : ''],
    ]);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readAudioVideo(file: File): Promise<InfoGroup[]> {
  const media = await import('mediabunny');
  const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
  try {
    if (!(await input.canRead())) return await readWithBrowser(file);
    const duration = await input.computeDuration();
    const tags = await input.getMetadataTags().catch(() => null);
    const groups = [
      ...group(t('Ses ve görüntü'), [
        [t('Kapsayıcı'), (await input.getFormat()).name],
        [t('Süre'), formatDuration(duration)],
        [t('Toplam bit hızı'), duration > 0 ? formatBitrate((file.size * 8) / duration) : ''],
      ]),
      ...group(t('Etiketler'), [
        [t('Başlığı'), tags?.title],
        [t('Sanatçı'), tags?.artist],
        [t('Albüm'), tags?.album],
        [t('Albüm sanatçısı'), tags?.albumArtist],
        [t('Parça'), tags?.trackNumber ? `${tags.trackNumber}${tags.tracksTotal ? ` / ${tags.tracksTotal}` : ''}` : ''],
        [t('Tür'), tags?.genre],
        [t('Tarih'), tags?.date ? formatDate(tags.date) : ''],
        [t('Oluşturulma'), formatDate(tags?.creationTime)],
        [t('Açıklama'), tags?.description],
        [t('Not'), tags?.comment],
        [t('Kapak resmi'), tags?.images?.length ? t('Var') : ''],
      ]),
    ];
    for (const track of await input.getTracks()) {
      // Bütün dosyayı taramamak için ilk paketlerden ölçülür
      const stats = await track.computePacketStats(300);
      const codec = codecName(await track.getCodec());
      if (track.isVideoTrack()) {
        const [width, height, rotation] = await Promise.all([
          track.getDisplayWidth(),
          track.getDisplayHeight(),
          track.getRotation(),
        ]);
        groups.push(
          ...group(t('Görüntü'), [
            [t('Kodek'), codec],
            [t('Çözünürlük'), `${width} x ${height}${ratioName(width, height)}`],
            [t('Kare hızı'), t('{0} kare/sn', number(stats.averagePacketRate, 2))],
            [t('Bit hızı'), formatBitrate(stats.averageBitrate)],
            [t('Döndürme'), rotation ? `${rotation}°` : ''],
          ])
        );
      } else if (track.isAudioTrack()) {
        const channels = await track.getNumberOfChannels();
        groups.push(
          ...group(t('Ses izi'), [
            [t('Kodek'), codec],
            [t('Örnekleme hızı'), `${number((await track.getSampleRate()) / 1000, 1)} kHz`],
            [t('Kanal'), channels === 1 ? t('Mono') : channels === 2 ? t('Stereo') : String(channels)],
            [t('Bit hızı'), formatBitrate(stats.averageBitrate)],
          ])
        );
      }
    }
    return groups;
  } finally {
    input.dispose();
  }
}

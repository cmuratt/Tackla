import { useState, useMemo, useEffect, type FC, type ChangeEvent } from 'react';
import {
  Type,
  Globe,
  Wifi,
  Mail,
  Phone,
  Download,
  Copy,
  Check,
  Sliders,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { QrDataType, QrOptions, WifiData, EmailData, PhoneData, ErrorCorrectionLevel } from './types';
import {
  generateQrDataUrl,
  generateQrSvg,
  buildWifiString,
  buildEmailString,
  buildPhoneString,
} from './utils';
import { useRemembered } from '../../../config/remembered';
import { t, type MessageKey } from '../../../i18n';

const COLOR_PRESETS: { name: MessageKey; fg: string; bg: string }[] = [
  { name: 'Klasik', fg: '#000000', bg: '#ffffff' },
  { name: 'Koyu Menekşe', fg: '#c4b5fd', bg: '#0d0d14' },
  { name: 'Siber Zümrüt', fg: '#6ee7b7', bg: '#0a0a0f' },
  { name: 'Okyanus Mavisi', fg: '#38bdf8', bg: '#0f172a' },
  { name: 'Altın Kehribar', fg: '#fcd34d', bg: '#1c1917' },
];

export const QrGenerator: FC = () => {
  const [dataType, setDataType] = useState<QrDataType>('url');

  // Input states
  const [textContent, setTextContent] = useState<string>(t('Tackla ile tamamen istemci taraflı web araçları.'));
  const [urlContent, setUrlContent] = useState<string>('https://cmuratt.github.io/Tackla/');
  const [wifiData, setWifiData] = useState<WifiData>({
    ssid: t('Ofis_Misafir_5G'),
    password: t('super-gizli-sifre'),
    encryption: 'WPA',
    hidden: false,
  });
  const [emailData, setEmailData] = useState<EmailData>({
    email: 'ad@ornek.com',
    subject: t('Merhaba Tackla'),
    body: t('Uygulamanız harika çalışıyor!'),
  });
  const [phoneData, setPhoneData] = useState<PhoneData>({
    phone: '+90 555 123 4567',
  });

  const [showWifiPassword, setShowWifiPassword] = useState<boolean>(false);

  // Customization states
  const [size, setSize] = useRemembered<number>('qr-size', 512);
  const [fgColor, setFgColor] = useRemembered<string>('qr-dark', '#000000');
  const [bgColor, setBgColor] = useRemembered<string>('qr-light', '#ffffff');
  const [errorCorrectionLevel, setErrorCorrectionLevel] = useState<ErrorCorrectionLevel>('M');

  // Output states
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Raw string value based on active template
  const rawValue = useMemo(() => {
    switch (dataType) {
      case 'text':
        return textContent;
      case 'url':
        return urlContent;
      case 'wifi':
        return buildWifiString(wifiData);
      case 'email':
        return buildEmailString(emailData);
      case 'phone':
        return buildPhoneString(phoneData);
      default:
        return '';
    }
  }, [dataType, textContent, urlContent, wifiData, emailData, phoneData]);

  const qrOptions: QrOptions = useMemo(
    () => ({
      size,
      fgColor,
      bgColor,
      errorCorrectionLevel,
    }),
    [size, fgColor, bgColor, errorCorrectionLevel]
  );

  // Update QR Code whenever rawValue or options change
  useEffect(() => {
    let isCancelled = false;
    async function updateQr() {
      if (!rawValue.trim()) {
        setQrDataUrl('');
        return;
      }
      setIsGenerating(true);
      try {
        const url = await generateQrDataUrl(rawValue, qrOptions);
        if (!isCancelled) {
          setQrDataUrl(url);
        }
      } catch {
        // error generating
      } finally {
        if (!isCancelled) {
          setIsGenerating(false);
        }
      }
    }

    updateQr();
    return () => {
      isCancelled = true;
    };
  }, [rawValue, qrOptions]);

  // Download PNG
  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `tackla_qrcode_${size}px.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download SVG
  const handleDownloadSvg = async () => {
    if (!rawValue.trim()) return;
    try {
      const svg = await generateQrSvg(rawValue, qrOptions);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tackla_qrcode.svg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  // Copy to clipboard
  const handleCopy = async () => {
    if (!qrDataUrl) return;
    try {
      // Convert data URL to Blob and copy image
      const res = await fetch(qrDataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: copy raw text
      await navigator.clipboard.writeText(rawValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* ─── Left Configuration Column (7 cols) ─── */}
      <div className="lg:col-span-7 flex flex-col gap-5">
        {/* Type Selector Tabs */}
        <div className="surface flex flex-wrap items-center gap-1.5 p-1">
          {[
            { id: 'url', label: t('Web URL'), icon: Globe },
            { id: 'text', label: t('Düz Metin'), icon: Type },
            { id: 'wifi', label: t('Wi-Fi Ağı'), icon: Wifi },
            { id: 'email', label: t('E-posta'), icon: Mail },
            { id: 'phone', label: t('Telefon'), icon: Phone },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setDataType(id as QrDataType)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium transition-colors ${
                dataType === id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Content Input Card */}
        <div className="surface p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-line">
            <span className="text-sm font-semibold text-ink">
              {t('İçerik Bilgileri')}
            </span>
            <span className="text-xs text-faint">
              {t('{0} karakter', rawValue.length)}
            </span>
          </div>

          {/* Type: URL */}
          {dataType === 'url' && (
            <div className="flex flex-col gap-2">
              <label htmlFor="url-input" className="text-xs font-medium text-muted">
                {t('Web Sitesi Adresi (URL)')}
              </label>
              <input
                id="url-input"
                type="url"
                value={urlContent}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setUrlContent(e.target.value)}
                placeholder="https://example.com"
                className="input-base text-sm"
              />
            </div>
          )}

          {/* Type: Text */}
          {dataType === 'text' && (
            <div className="flex flex-col gap-2">
              <label htmlFor="text-input" className="text-xs font-medium text-muted">
                {t('Metin İçeriği')}
              </label>
              <textarea
                id="text-input"
                value={textContent}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setTextContent(e.target.value)}
                placeholder={t('QR kod içerisine gömmek istediğiniz metni yazın...')}
                rows={4}
                className="input-base text-sm resize-y"
              />
            </div>
          )}

          {/* Type: Wi-Fi */}
          {dataType === 'wifi' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="wifi-ssid" className="text-xs font-medium text-muted">
                  {t('Ağ Adı (SSID)')}
                </label>
                <input
                  id="wifi-ssid"
                  type="text"
                  value={wifiData.ssid}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setWifiData({ ...wifiData, ssid: e.target.value })
                  }
                  placeholder={t('Ev_Kablosuz_Agi')}
                  className="input-base text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wifi-encryption" className="text-xs font-medium text-muted">
                    {t('Şifreleme Türü')}
                  </label>
                  <select
                    id="wifi-encryption"
                    value={wifiData.encryption}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                      setWifiData({
                        ...wifiData,
                        encryption: e.target.value as 'WPA' | 'WEP' | 'nopass',
                      })
                    }
                    className="input-base text-sm"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">{t('Şifresiz (Açık Ağ)')}</option>
                  </select>
                </div>

                {wifiData.encryption !== 'nopass' && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="wifi-password" className="text-xs font-medium text-muted">
                      {t('Ağ Şifresi')}
                    </label>
                    <div className="relative">
                      <input
                        id="wifi-password"
                        type={showWifiPassword ? 'text' : 'password'}
                        value={wifiData.password}
                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                          setWifiData({ ...wifiData, password: e.target.value })
                        }
                        placeholder={t('Şifrenizi girin...')}
                        className="input-base text-sm pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWifiPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                      >
                        {showWifiPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 mt-1 cursor-pointer select-none text-xs text-muted">
                <input
                  type="checkbox"
                  checked={wifiData.hidden || false}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setWifiData({ ...wifiData, hidden: e.target.checked })
                  }
                  className="rounded bg-sunken border-line text-muted focus:ring-0"
                />
                <span>{t('Gizli Ağ (SSID yayınlanmıyor)')}</span>
              </label>
            </div>
          )}

          {/* Type: Email */}
          {dataType === 'email' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email-to" className="text-xs font-medium text-muted">
                  {t('Alıcı E-posta')}
                </label>
                <input
                  id="email-to"
                  type="email"
                  value={emailData.email}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setEmailData({ ...emailData, email: e.target.value })
                  }
                  placeholder="ornek@alanadi.com"
                  className="input-base text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="email-subject" className="text-xs font-medium text-muted">
                  {t('Konu')}
                </label>
                <input
                  id="email-subject"
                  type="text"
                  value={emailData.subject}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setEmailData({ ...emailData, subject: e.target.value })
                  }
                  placeholder={t('E-posta konusu...')}
                  className="input-base text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="email-body" className="text-xs font-medium text-muted">
                  {t('Mesaj Gövdesi')}
                </label>
                <textarea
                  id="email-body"
                  value={emailData.body}
                  onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                    setEmailData({ ...emailData, body: e.target.value })
                  }
                  placeholder={t('Varsayılan mesaj metni...')}
                  rows={3}
                  className="input-base text-sm resize-y"
                />
              </div>
            </div>
          )}

          {/* Type: Phone */}
          {dataType === 'phone' && (
            <div className="flex flex-col gap-2">
              <label htmlFor="phone-input" className="text-xs font-medium text-muted">
                {t('Telefon Numarası')}
              </label>
              <input
                id="phone-input"
                type="tel"
                value={phoneData.phone}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setPhoneData({ phone: e.target.value })
                }
                placeholder="+90 555 123 4567"
                className="input-base text-sm"
              />
            </div>
          )}
        </div>

        {/* Customization Card */}
        <div className="surface p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-2 border-b border-line">
            <Sliders size={16} className="text-muted" />
            <span className="text-sm font-semibold text-ink">
              {t('Görsel Kişiselleştirme')}
            </span>
          </div>

          {/* Preset Palettes */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted">
              {t('Hazır Renk Paletleri')}
            </span>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setFgColor(preset.fg);
                    setBgColor(preset.bg);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-sunken hover:bg-line border border-line transition-colors"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-line shrink-0"
                    style={{ background: preset.fg }}
                  />
                  <span>{t(preset.name)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Colors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted">
                {t('Ön Plan Rengi (Kod Rengi)')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setFgColor(e.target.value)}
                  className="w-9 h-9 rounded-md cursor-pointer bg-transparent border-0 p-0"
                />
                <input
                  type="text"
                  value={fgColor}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setFgColor(e.target.value)}
                  className="input-base text-xs font-mono py-1.5"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted">
                {t('Arka Plan Rengi')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setBgColor(e.target.value)}
                  className="w-9 h-9 rounded-md cursor-pointer bg-transparent border-0 p-0"
                />
                <input
                  type="text"
                  value={bgColor}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setBgColor(e.target.value)}
                  className="input-base text-xs font-mono py-1.5"
                />
              </div>
            </div>
          </div>

          {/* Size & Error Correction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-line">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted">
                {t('Çıktı Çözünürlüğü')}
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[128, 256, 512, 1024].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`py-1.5 text-xs font-mono rounded-md transition-colors ${
                      size === s
                        ? 'bg-ink text-paper font-semibold'
                        : 'bg-sunken hover:bg-line text-muted'
                    }`}
                  >
                    {s}px
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted">
                {t('Hata Düzeltme Seviyesi')}
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { lvl: 'L', desc: t('%{0}', 7) },
                  { lvl: 'M', desc: t('%{0}', 15) },
                  { lvl: 'Q', desc: t('%{0}', 25) },
                  { lvl: 'H', desc: t('%{0}', 30) },
                ].map(({ lvl, desc }) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setErrorCorrectionLevel(lvl as ErrorCorrectionLevel)}
                    className={`py-1.5 text-xs rounded-md transition-colors flex flex-col items-center ${
                      errorCorrectionLevel === lvl
                        ? 'bg-ink text-paper font-semibold'
                        : 'bg-sunken hover:bg-line text-muted'
                    }`}
                    title={t('Seviye {0} (~{1} hasar toleransı)', lvl, desc)}
                  >
                    <span>{lvl}</span>
                    <span className="text-xs opacity-75">{desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Right Live Preview Column (5 cols) ─── */}
      <div className="lg:col-span-5 flex flex-col gap-4 sticky top-20">
        <div className="surface p-6 flex flex-col items-center gap-5">
          <div className="w-full flex items-center justify-between pb-3 border-b border-line">
            <span className="text-xs font-semibold text-faint flex items-center gap-1.5">
              {t('Canlı Önizleme')}
            </span>
            <span className="text-xs text-faint font-mono">
              {size}x{size}px
            </span>
          </div>

          {/* QR Code Container */}
          <div
            className="p-4 rounded-lg flex items-center justify-center transition-colors min-h-[260px] w-full max-w-[280px]"
            style={{ background: bgColor }}
          >
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted">
                <div className="spinner w-8 h-8" />
                <span className="text-xs font-mono">{t('Üretiliyor...')}</span>
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={t('Üretilen QR Kod')}
                className="w-full h-auto object-contain rounded-md"
              />
            ) : (
              <div className="py-12 text-xs text-muted text-center">
                {t('İçerik giriniz')}
              </div>
            )}
          </div>

          {/* Export Actions */}
          <div className="flex flex-col gap-2 w-full pt-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleDownloadPng}
                disabled={!qrDataUrl}
                className="btn-accent justify-center text-xs py-2 disabled:opacity-40 disabled:cursor-not-allowed"
                title={t('Yüksek çözünürlüklü PNG görseli olarak indir')}
              >
                <Download size={14} />
                <span>{t('PNG İndir')}</span>
              </button>

              <button
                onClick={handleDownloadSvg}
                disabled={!qrDataUrl}
                className="btn-ghost justify-center text-xs py-2 disabled:opacity-40 disabled:cursor-not-allowed"
                title={t('Vektörel SVG olarak indir')}
              >
                <Download size={14} />
                <span>{t('SVG İndir')}</span>
              </button>
            </div>

            <button
              onClick={handleCopy}
              disabled={!qrDataUrl}
              className="btn-ghost justify-center text-xs py-2 disabled:opacity-40 disabled:cursor-not-allowed w-full"
              title={t('Görseli doğrudan panoya kopyala')}
            >
              {copied ? (
                <>
                  <Check size={14} className="text-good" />
                  <span className="text-good font-medium">{t('Panoya Kopyalandı!')}</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>{t('Panoya Kopyala')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

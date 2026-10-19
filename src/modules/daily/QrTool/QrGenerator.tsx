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
  Sparkles,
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

const COLOR_PRESETS = [
  { name: 'Klasik', fg: '#000000', bg: '#ffffff' },
  { name: 'Koyu Menekşe', fg: '#c4b5fd', bg: '#0d0d14' },
  { name: 'Siber Zümrüt', fg: '#6ee7b7', bg: '#0a0a0f' },
  { name: 'Okyanus Mavisi', fg: '#38bdf8', bg: '#0f172a' },
  { name: 'Altın Kehribar', fg: '#fcd34d', bg: '#1c1917' },
];

export const QrGenerator: FC = () => {
  const [dataType, setDataType] = useState<QrDataType>('url');

  // Input states
  const [textContent, setTextContent] = useState<string>('Tackla ile tamamen istemci taraflı web araçları.');
  const [urlContent, setUrlContent] = useState<string>('https://tackla.app');
  const [wifiData, setWifiData] = useState<WifiData>({
    ssid: 'Ofis_Misafir_5G',
    password: 'super-gizli-sifre',
    encryption: 'WPA',
    hidden: false,
  });
  const [emailData, setEmailData] = useState<EmailData>({
    email: 'destek@tackla.app',
    subject: 'Merhaba Tackla',
    body: 'Uygulamanız harika çalışıyor!',
  });
  const [phoneData, setPhoneData] = useState<PhoneData>({
    phone: '+90 555 123 4567',
  });

  const [showWifiPassword, setShowWifiPassword] = useState<boolean>(false);

  // Customization states
  const [size, setSize] = useState<number>(512);
  const [fgColor, setFgColor] = useState<string>('#000000');
  const [bgColor, setBgColor] = useState<string>('#ffffff');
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
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          {[
            { id: 'url', label: 'Web URL', icon: Globe },
            { id: 'text', label: 'Düz Metin', icon: Type },
            { id: 'wifi', label: 'Wi-Fi Ağı', icon: Wifi },
            { id: 'email', label: 'E-posta', icon: Mail },
            { id: 'phone', label: 'Telefon', icon: Phone },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setDataType(id as QrDataType)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all ${
                dataType === id
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Content Input Card */}
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              İçerik Bilgileri
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {rawValue.length} karakter
            </span>
          </div>

          {/* Type: URL */}
          {dataType === 'url' && (
            <div className="flex flex-col gap-2">
              <label htmlFor="url-input" className="text-xs font-medium text-[var(--text-secondary)]">
                Web Sitesi Adresi (URL)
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
              <label htmlFor="text-input" className="text-xs font-medium text-[var(--text-secondary)]">
                Metin İçeriği
              </label>
              <textarea
                id="text-input"
                value={textContent}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setTextContent(e.target.value)}
                placeholder="QR kod içerisine gömmek istediğiniz metni yazın..."
                rows={4}
                className="input-base text-sm resize-y"
              />
            </div>
          )}

          {/* Type: Wi-Fi */}
          {dataType === 'wifi' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="wifi-ssid" className="text-xs font-medium text-[var(--text-secondary)]">
                  Ağ Adı (SSID)
                </label>
                <input
                  id="wifi-ssid"
                  type="text"
                  value={wifiData.ssid}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setWifiData({ ...wifiData, ssid: e.target.value })
                  }
                  placeholder="Ev_Kablosuz_Agi"
                  className="input-base text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wifi-encryption" className="text-xs font-medium text-[var(--text-secondary)]">
                    Şifreleme Türü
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
                    <option value="nopass">Şifresiz (Açık Ağ)</option>
                  </select>
                </div>

                {wifiData.encryption !== 'nopass' && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="wifi-password" className="text-xs font-medium text-[var(--text-secondary)]">
                      Ağ Şifresi
                    </label>
                    <div className="relative">
                      <input
                        id="wifi-password"
                        type={showWifiPassword ? 'text' : 'password'}
                        value={wifiData.password}
                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                          setWifiData({ ...wifiData, password: e.target.value })
                        }
                        placeholder="Şifrenizi girin..."
                        className="input-base text-sm pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWifiPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-white"
                      >
                        {showWifiPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 mt-1 cursor-pointer select-none text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={wifiData.hidden || false}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setWifiData({ ...wifiData, hidden: e.target.checked })
                  }
                  className="rounded bg-white/10 border-white/20 text-violet-600 focus:ring-0"
                />
                <span>Gizli Ağ (SSID yayınlanmıyor)</span>
              </label>
            </div>
          )}

          {/* Type: Email */}
          {dataType === 'email' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email-to" className="text-xs font-medium text-[var(--text-secondary)]">
                  Alıcı E-posta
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
                <label htmlFor="email-subject" className="text-xs font-medium text-[var(--text-secondary)]">
                  Konu
                </label>
                <input
                  id="email-subject"
                  type="text"
                  value={emailData.subject}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setEmailData({ ...emailData, subject: e.target.value })
                  }
                  placeholder="E-posta konusu..."
                  className="input-base text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="email-body" className="text-xs font-medium text-[var(--text-secondary)]">
                  Mesaj Gövdesi
                </label>
                <textarea
                  id="email-body"
                  value={emailData.body}
                  onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                    setEmailData({ ...emailData, body: e.target.value })
                  }
                  placeholder="Varsayılan mesaj metni..."
                  rows={3}
                  className="input-base text-sm resize-y"
                />
              </div>
            </div>
          )}

          {/* Type: Phone */}
          {dataType === 'phone' && (
            <div className="flex flex-col gap-2">
              <label htmlFor="phone-input" className="text-xs font-medium text-[var(--text-secondary)]">
                Telefon Numarası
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
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-4 shadow-xl">
          <div className="flex items-center gap-2 pb-2 border-b border-white/5">
            <Sliders size={16} className="text-violet-400" />
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Görsel Kişiselleştirme
            </span>
          </div>

          {/* Preset Palettes */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Hazır Renk Paletleri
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
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white/5 hover:bg-white/10 border border-white/5 transition-colors"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                    style={{ background: preset.fg }}
                  />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Colors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Ön Plan Rengi (Kod Rengi)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setFgColor(e.target.value)}
                  className="w-9 h-9 rounded-lg cursor-pointer bg-transparent border-0 p-0"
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
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Arka Plan Rengi
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setBgColor(e.target.value)}
                  className="w-9 h-9 rounded-lg cursor-pointer bg-transparent border-0 p-0"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/5">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Çıktı Çözünürlüğü
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[128, 256, 512, 1024].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`py-1.5 text-xs font-mono rounded-lg transition-all ${
                      size === s
                        ? 'bg-violet-600 text-white font-bold'
                        : 'bg-white/5 hover:bg-white/10 text-[var(--text-secondary)]'
                    }`}
                  >
                    {s}px
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Hata Düzeltme Seviyesi
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { lvl: 'L', desc: '%7' },
                  { lvl: 'M', desc: '%15' },
                  { lvl: 'Q', desc: '%25' },
                  { lvl: 'H', desc: '%30' },
                ].map(({ lvl, desc }) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setErrorCorrectionLevel(lvl as ErrorCorrectionLevel)}
                    className={`py-1.5 text-xs rounded-lg transition-all flex flex-col items-center ${
                      errorCorrectionLevel === lvl
                        ? 'bg-violet-600 text-white font-bold'
                        : 'bg-white/5 hover:bg-white/10 text-[var(--text-secondary)]'
                    }`}
                    title={`Seviye ${lvl} (~${desc} hasar toleransı)`}
                  >
                    <span>{lvl}</span>
                    <span className="text-[10px] opacity-75">{desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Right Live Preview Column (5 cols) ─── */}
      <div className="lg:col-span-5 flex flex-col gap-4 sticky top-20">
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col items-center gap-5 shadow-2xl">
          <div className="w-full flex items-center justify-between pb-3 border-b border-white/5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <Sparkles size={13} className="text-violet-400" />
              Canlı Önizleme
            </span>
            <span className="text-xs text-[var(--text-muted)] font-mono">
              {size}x{size}px
            </span>
          </div>

          {/* QR Code Container */}
          <div
            className="p-4 rounded-2xl shadow-xl flex items-center justify-center transition-all min-h-[260px] w-full max-w-[280px]"
            style={{ background: bgColor }}
          >
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-400">
                <div className="spinner w-8 h-8" />
                <span className="text-xs font-mono">Üretiliyor...</span>
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Üretilen QR Kod"
                className="w-full h-auto object-contain rounded-lg transition-transform hover:scale-105"
              />
            ) : (
              <div className="py-12 text-xs text-slate-400 text-center">
                İçerik giriniz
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
                title="Yüksek çözünürlüklü PNG görseli olarak indir"
              >
                <Download size={14} />
                <span>PNG İndir</span>
              </button>

              <button
                onClick={handleDownloadSvg}
                disabled={!qrDataUrl}
                className="btn-ghost justify-center text-xs py-2 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Vektörel SVG olarak indir"
              >
                <Download size={14} />
                <span>SVG İndir</span>
              </button>
            </div>

            <button
              onClick={handleCopy}
              disabled={!qrDataUrl}
              className="btn-ghost justify-center text-xs py-2 disabled:opacity-40 disabled:cursor-not-allowed w-full"
              title="Görseli doğrudan panoya kopyala"
            >
              {copied ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span className="text-emerald-400 font-medium">Panoya Kopyalandı!</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>Panoya Kopyala</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

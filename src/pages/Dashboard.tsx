import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Zap,
  ArrowRight,
  Sparkles,
  FileText,
  CalendarDays,
  FilePlus2,
  ImageDown,
  Info,
  Shield,
  Globe,
  Cpu,
  FileImage,
  FileStack,
  QrCode,
  Code2,
  GitCompare,
  Table,
  Images,
  RefreshCw,
  Crop,
  Braces,
} from 'lucide-react';
import { tools } from '../config/tools';
import type { Tool, ToolCategory } from '../types/tool';
import { CATEGORY_META } from '../types/tool';
import { CategoryBadge, Badge } from '../components/common/Badge';

// ─── Icon map ────────────────────────────────────────────────────────────────
const ICON_MAP: Record<string, React.FC<{ size?: number; style?: React.CSSProperties }>> = {
  FileText,
  CalendarDays,
  FilePlus2,
  ImageDown,
  Info,
  FileImage,
  FileStack,
  QrCode,
  Code2,
  GitCompare,
  Table,
  Images,
  RefreshCw,
  Crop,
  Braces,
};

function ToolIcon({ name, size = 20, style }: { name: string; size?: number; style?: React.CSSProperties }) {
  const Icon = ICON_MAP[name] ?? Zap;
  return <Icon size={size} style={style} />;
}

// ─── Category tab ─────────────────────────────────────────────────────────────
type FilterCategory = ToolCategory | 'all';

const CATEGORY_TABS: FilterCategory[] = ['all', 'text', 'daily', 'pdf', 'image', 'media'];

// ─── Tool Card ───────────────────────────────────────────────────────────────
const CATEGORY_ICON_COLORS: Record<ToolCategory, string> = {
  text: '#c4b5fd',
  daily: '#6ee7b7',
  pdf: '#fca5a5',
  image: '#fcd34d',
  media: '#7dd3fc',
};

const CATEGORY_ICON_BG: Record<ToolCategory, string> = {
  text: 'rgba(139,92,246,0.12)',
  daily: 'rgba(16,185,129,0.12)',
  pdf: 'rgba(244,63,94,0.12)',
  image: 'rgba(245,158,11,0.12)',
  media: 'rgba(14,165,233,0.12)',
};

interface ToolCardProps {
  tool: Tool;
  index: number;
}

const ToolCard: React.FC<ToolCardProps> = ({ tool, index }) => {
  const navigate = useNavigate();

  return (
    <article
      className="glass-card rounded-2xl p-5 cursor-pointer flex flex-col gap-4 animate-slide-up group"
      style={{ animationDelay: `${index * 40}ms`, animationFillMode: 'both' }}
      onClick={() => navigate(tool.path)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && navigate(tool.path)}
      aria-label={`${tool.title} aracını aç`}
    >
      {/* Icon + badges row */}
      <div className="flex items-start justify-between gap-2">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110"
          style={{
            background: CATEGORY_ICON_BG[tool.category],
            border: `1px solid ${CATEGORY_ICON_COLORS[tool.category]}22`,
          }}
        >
          <ToolIcon
            name={tool.icon}
            size={20}
            style={{ color: CATEGORY_ICON_COLORS[tool.category] }}
          />
        </div>
        <div className="flex items-center gap-1 flex-wrap justify-end">
          {tool.isNew && <Badge label="Yeni" color="violet" />}
          {tool.isBeta && <Badge label="Beta" color="amber" />}
        </div>
      </div>

      {/* Text */}
      <div className="flex flex-col gap-1.5">
        <h3
          className="font-semibold text-sm leading-snug"
          style={{ color: 'var(--text-primary)' }}
        >
          {tool.title}
        </h3>
        <p
          className="text-xs leading-relaxed line-clamp-2"
          style={{ color: 'var(--text-secondary)' }}
        >
          {tool.description}
        </p>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <CategoryBadge category={tool.category} />
        <ArrowRight
          size={14}
          className="transition-transform group-hover:translate-x-1"
          style={{ color: 'var(--text-muted)' }}
        />
      </div>
    </article>
  );
};

// ─── Hero section ─────────────────────────────────────────────────────────────
const HeroStats = () => (
  <div className="flex flex-wrap justify-center gap-6 mt-6">
    {[
      { icon: Cpu, value: `${tools.length}`, label: 'Araç' },
      { icon: Shield, label: 'Gizli & Güvenli', value: '%100' },
      { icon: Globe, label: 'Sunucu Yok', value: '∞ Ücretsiz' },
    ].map(({ icon: Icon, value, label }) => (
      <div key={label} className="flex items-center gap-2">
        <Icon size={14} style={{ color: 'var(--accent-primary)' }} />
        <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          {value}
        </span>
        <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {label}
        </span>
      </div>
    ))}
  </div>
);

// ─── Dashboard page ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return tools.filter((tool) => {
      const matchesCategory =
        activeCategory === 'all' || tool.category === activeCategory;
      const matchesQuery =
        !q ||
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.tags?.some((t) => t.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [query, activeCategory]);

  return (
    <main className="flex-1 w-full animate-fade-in">
      {/* ── Hero ── */}
      <section
        className="w-full py-16 px-4 sm:px-6 text-center relative overflow-hidden"
        aria-labelledby="dashboard-heading"
      >
        {/* Background glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 60% 40% at 50% 0%, rgba(139,92,246,0.12) 0%, transparent 70%)',
          }}
        />

        <div className="relative max-w-3xl mx-auto flex flex-col items-center gap-4">
          {/* Pill */}
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold"
            style={{
              background: 'rgba(139,92,246,0.15)',
              border: '1px solid rgba(139,92,246,0.35)',
              color: '#c4b5fd',
            }}
          >
            <Sparkles size={12} />
            İsviçre Çakısı Web Araçları
          </div>

          <h1
            id="dashboard-heading"
            className="text-4xl sm:text-5xl font-black tracking-tight leading-tight"
          >
            <span style={{ color: 'var(--text-primary)' }}>Her Şey</span>{' '}
            <span className="gradient-text">Tarayıcınızda</span>
          </h1>

          <p
            className="text-base sm:text-lg max-w-xl leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Dosyalarınız hiçbir zaman sunucuya gönderilmez. Tüm işlemler
            doğrudan tarayıcınızda, anında ve güvenli biçimde gerçekleşir.
          </p>

          <HeroStats />
        </div>
      </section>

      {/* ── Search + Filters ── */}
      <section
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6"
        aria-label="Araç arama ve filtreleme"
      >
        {/* Search bar */}
        <div className="relative max-w-2xl mx-auto mb-6">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            id="tool-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Araç ara... (örn: kelime, pdf, yaş)"
            className="input-base pl-11 h-12 rounded-2xl text-sm"
            aria-label="Araç ara"
            autoComplete="off"
          />
          {query && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs px-2 py-1 rounded"
              style={{
                background: 'var(--bg-card)',
                color: 'var(--text-muted)',
                border: '1px solid var(--border-subtle)',
              }}
              onClick={() => setQuery('')}
              aria-label="Aramayı temizle"
            >
              ✕
            </button>
          )}
        </div>

        {/* Category tabs */}
        <div
          className="flex flex-wrap gap-2 justify-center mb-8"
          role="tablist"
          aria-label="Kategori filtresi"
        >
          {CATEGORY_TABS.map((cat) => {
            const meta = CATEGORY_META[cat];
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                  isActive ? 'shadow-lg scale-105' : 'hover:scale-105'
                }`}
                style={
                  isActive
                    ? {
                        background:
                          'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                        color: 'white',
                        border: '1px solid transparent',
                      }
                    : {
                        background: 'var(--bg-card)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-subtle)',
                      }
                }
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Tool Grid ── */}
      <section
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16"
        aria-label="Araç listesi"
      >
        {filtered.length > 0 ? (
          <>
            <p
              className="text-xs mb-4"
              style={{ color: 'var(--text-muted)' }}
              aria-live="polite"
            >
              {filtered.length} araç gösteriliyor
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((tool, i) => (
                <ToolCard key={tool.id} tool={tool} index={i} />
              ))}
            </div>
          </>
        ) : (
          <div
            className="flex flex-col items-center justify-center py-24 gap-3 text-center animate-fade-in"
            aria-live="polite"
          >
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Search size={22} style={{ color: 'var(--text-muted)' }} />
            </div>
            <p
              className="text-base font-medium"
              style={{ color: 'var(--text-primary)' }}
            >
              Sonuç bulunamadı
            </p>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              "{query}" için eşleşen araç yok. Farklı bir terim deneyin.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

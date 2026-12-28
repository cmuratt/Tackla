import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Wrench,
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
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Implement } from '../components/layout/Implement';
import { tools } from '../config/tools';
import { CATEGORY_META } from '../types/tool';
import type { Tool, ToolCategory } from '../types/tool';

/** tools.ts'teki `icon` adları. Yeni bir ikon kullanan araç buraya da eklenmeli. */
const ICON_MAP: Record<string, LucideIcon> = {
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

const CATEGORIES: ToolCategory[] = ['text', 'daily', 'pdf', 'image', 'media'];

/** Türkçe büyük/küçük harf ve ı/i farkını yok sayar. */
const normalize = (value: string) => value.toLocaleLowerCase('tr').replaceAll('ı', 'i');

/** Parçaların sapa göre açıları: çakı yelpaze gibi açılır. */
const ANGLES: Record<ToolCategory, number> = { text: -13, daily: -6, pdf: 0, image: 6, media: 13 };

function ToolRow({ tool }: { tool: Tool }) {
  const Icon = ICON_MAP[tool.icon] ?? Wrench;
  return (
    <li>
      <Link
        to={tool.path}
        className="group flex items-start gap-3.5 rounded-lg px-3 py-3 transition-colors hover:bg-sunken"
      >
        <Icon size={21} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 font-semibold">
            {tool.title}
            {tool.isNew && <Badge>Yeni</Badge>}
            {tool.isBeta && <Badge tone="warn">Beta</Badge>}
          </span>
          <span className="block text-sm text-muted">{tool.description}</span>
        </span>
      </Link>
    </li>
  );
}

export default function Dashboard() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategory | null>(null);

  const groups = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return CATEGORIES.filter((id) => !category || id === category)
      .map((id) => ({
        id,
        tools: tools.filter(
          (tool) =>
            tool.category === id &&
            words.every((word) =>
              normalize([tool.title, tool.description, ...(tool.tags ?? [])].join(' ')).includes(word)
            )
        ),
      }))
      .filter((group) => group.tools.length > 0);
  }, [query, category]);

  const reset = () => {
    setQuery('');
    setCategory(null);
  };

  return (
    <main className="page flex-1 pb-12">
      {/* Çakı: parçalar kategori filtresi, sap başlık ve arama */}
      <div className="knife">
        <div className="knife-tools" role="group" aria-label="Kategori filtresi">
          {CATEGORIES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={category === id}
              onClick={() => setCategory(category === id ? null : id)}
              className="knife-tool"
              data-state={category === null ? 'open' : category === id ? 'active' : 'folded'}
              style={{ '--angle': `${ANGLES[id]}deg` } as React.CSSProperties}
            >
              <span className="knife-steel">
                <Implement category={id} />
              </span>
              <span className="knife-label">{CATEGORY_META[id].label}</span>
            </button>
          ))}
        </div>
        <div className="handle knife-handle">
          <h1 className="display text-[2rem] sm:text-5xl">Tarayıcınızda açılan çakı</h1>
          <p className="mt-3 max-w-lg text-white/90 sm:text-lg">
            Metin, PDF ve görsel işleri için küçük araçlar. Dosyalarınız bilgisayarınızdan çıkmaz.
          </p>
          <label className="relative mt-6 block w-full max-w-md">
            <span className="sr-only">Araç ara</span>
            <Search
              size={19}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#5a6167]"
            />
            <input
              id="tool-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Araç ara, örneğin pdf böl"
              autoComplete="off"
              className="knife-search"
            />
          </label>
        </div>
      </div>

      <div className="mt-8" aria-live="polite">
        {(category || query) && groups.length > 0 && (
          <button
            type="button"
            onClick={reset}
            className="mb-4 text-sm font-medium text-muted underline underline-offset-4 hover:text-ink"
          >
            Tüm araçları göster
          </button>
        )}
        <div className={groups.length > 1 ? 'gap-5 md:columns-2' : ''}>
          {groups.map((group) => (
            <section
              key={group.id}
              aria-labelledby={`category-${group.id}`}
              className="surface mb-5 break-inside-avoid p-3"
            >
              <h2 id={`category-${group.id}`} className="display px-3 pt-2 pb-1 text-lg">
                {CATEGORY_META[group.id].label}
              </h2>
              <ul className={groups.length === 1 ? 'grid sm:grid-cols-2' : ''}>
                {group.tools.map((tool) => (
                  <ToolRow key={tool.id} tool={tool} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        {groups.length === 0 && (
          <div className="surface px-6 py-10 text-center">
            <p className="font-semibold">Bu aramaya uyan araç yok</p>
            <button type="button" className="btn-ghost mt-4 text-sm" onClick={reset}>
              Tüm araçları göster
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

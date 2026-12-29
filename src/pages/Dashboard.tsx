import { useState } from 'react';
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
  GraduationCap,
  Presentation,
  FileOutput,
  FileType,
  Maximize2,
  Eraser,
  ScanText,
  FileSpreadsheet,
  Clapperboard,
  Film,
  Music,
  Scissors,
  Shrink,
  LoaderPinwheel,
  Gift,
  Timer,
  Scale,
  KeyRound,
  Ruler,
  Video,
  PenLine,
  Files,
  IdCard,
  LayoutGrid,
  EyeOff,
  Type,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Implement } from '../components/layout/Implement';
import { tools } from '../config/tools';
import { CATEGORY_META } from '../types/tool';
import type { Tool, ToolCategory } from '../types/tool';
import { t } from '../i18n';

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
  GraduationCap,
  Presentation,
  FileOutput,
  FileType,
  Maximize2,
  Eraser,
  ScanText,
  FileSpreadsheet,
  Clapperboard,
  Film,
  Music,
  Scissors,
  Shrink,
  LoaderPinwheel,
  Gift,
  Timer,
  Scale,
  KeyRound,
  Ruler,
  Video,
  PenLine,
  Files,
  IdCard,
  LayoutGrid,
  EyeOff,
  Type,
};

const CATEGORIES: ToolCategory[] = ['text', 'daily', 'pdf', 'image', 'media'];

/** Geniş ekrandaki iki sütun; araç sayıları birbirine yakın olacak şekilde dağıtıldı. */
const COLUMNS: ToolCategory[][] = [
  ['text', 'daily', 'media'],
  ['image', 'pdf'],
];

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
            {t(tool.title)}
            {tool.isNew && <Badge>{t('Yeni')}</Badge>}
            {tool.isBeta && <Badge tone="warn">{t('Beta')}</Badge>}
          </span>
          <span className="block text-sm text-muted">{t(tool.description)}</span>
        </span>
      </Link>
    </li>
  );
}

export default function Dashboard() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategory | null>(null);

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (tool: Tool) => {
    // Her iki dildeki adıyla da bulunabilsin
    const haystack = normalize(
      [tool.title, tool.description, t(tool.title), t(tool.description), ...(tool.tags ?? [])].join(' ')
    );
    return words.every((word) => haystack.includes(word));
  };
  const groups = CATEGORIES.filter((id) => !category || id === category)
    .map((id) => ({ id, tools: tools.filter((tool) => tool.category === id && matches(tool)) }))
    .filter((group) => group.tools.length > 0);

  const byColumn = COLUMNS.map((ids) => ids.flatMap((id) => groups.filter((group) => group.id === id)));
  // Aramada sütunlardan biri boş kalırsa kutular iki yana paylaştırılır
  const columns = byColumn.every((column) => column.length > 0)
    ? byColumn
    : [groups.filter((_, i) => i % 2 === 0), groups.filter((_, i) => i % 2 === 1)];
  const isFiltered = category !== null || words.length > 0;

  const reset = () => {
    setQuery('');
    setCategory(null);
  };

  return (
    <main className="page flex-1 pb-12">
      {/* Çakı: parçalar kategori filtresi, sap başlık ve arama */}
      <div className="knife">
        <div className="knife-tools" role="group" aria-label={t('Kategori filtresi')}>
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
              <span className="knife-label">{t(CATEGORY_META[id].label)}</span>
            </button>
          ))}
        </div>
        <div className="handle knife-handle">
          <h1 className="display text-xl sm:text-2xl">{t('Tarayıcınızda açılan çakı')}</h1>
          <label className="relative block w-full sm:max-w-xs">
            <span className="sr-only">{t('Araç ara')}</span>
            <Search
              size={17}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#5a6167]"
            />
            <input
              id="tool-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Araç ara, örneğin pdf böl')}
              autoComplete="off"
              className="knife-search"
            />
          </label>
        </div>
      </div>

      <div className="mt-6" aria-live="polite">
        {(category || query) && groups.length > 0 && (
          <button
            type="button"
            onClick={reset}
            className="mb-4 text-sm font-medium text-muted underline underline-offset-4 hover:text-ink"
          >
            {t('Tüm araçları göster')}
          </button>
        )}
        {/* Dar ekranda sütunlar kalkar, kutular çakıdaki sırayla dizilir */}
        <div className={groups.length > 1 ? 'flex flex-col gap-5 md:grid md:grid-cols-2' : ''}>
          {columns.map((column, i) => (
            <div key={i} className="contents md:flex md:flex-col md:gap-5">
              {column.map((group) => (
                <section
                  key={group.id}
                  aria-labelledby={`category-${group.id}`}
                  className={`surface order-(--order) flex flex-col p-3 md:order-none ${isFiltered ? '' : 'md:grow-(--rows)'}`}
                  style={{ '--order': CATEGORIES.indexOf(group.id), '--rows': group.tools.length } as React.CSSProperties}
                >
                  <h2 id={`category-${group.id}`} className="display px-3 pt-2 pb-1 text-lg">
                    {t(CATEGORY_META[group.id].label)}
                  </h2>
                  {/* Sütunlar aynı hizada bitsin diye aradaki küçük fark satırlara dağılır */}
                  <ul className={groups.length === 1 ? 'grid sm:grid-cols-2' : 'flex grow flex-col justify-between'}>
                    {group.tools.map((tool) => (
                      <ToolRow key={tool.id} tool={tool} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ))}
        </div>
        {groups.length === 0 && (
          <div className="surface px-6 py-10 text-center">
            <p className="font-semibold">{t('Bu aramaya uyan araç yok')}</p>
            <button type="button" className="btn-ghost mt-4 text-sm" onClick={reset}>
              {t('Tüm araçları göster')}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

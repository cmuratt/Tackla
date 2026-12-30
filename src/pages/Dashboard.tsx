import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { searchTools } from '../config/search';
import { Badge } from '../components/common/Badge';
import { FavoriteButton } from '../components/common/FavoriteButton';
import { ToolIcon } from '../components/common/ToolIcon';
import { HomeDrop } from '../components/layout/HomeDrop';
import { Implement } from '../components/layout/Implement';
import { clearRecent, useShortcuts } from '../config/shortcuts';
import { getToolById, tools } from '../config/tools';
import { CATEGORY_META } from '../types/tool';
import type { Tool, ToolCategory } from '../types/tool';
import { t } from '../i18n';

const CATEGORIES: ToolCategory[] = ['text', 'daily', 'pdf', 'image', 'media'];

/** Geniş ekrandaki iki sütun; araç sayıları birbirine yakın olacak şekilde dağıtıldı. */
const COLUMNS: ToolCategory[][] = [
  ['text', 'daily', 'media'],
  ['image', 'pdf'],
];

/** Parçaların sapa göre açıları: çakı yelpaze gibi açılır. */
const ANGLES: Record<ToolCategory, number> = { text: -13, daily: -6, pdf: 0, image: 6, media: 13 };

function ToolRow({ tool }: { tool: Tool }) {
  const isFavorite = useShortcuts().favorites.includes(tool.id);
  return (
    <li className="group relative">
      <Link
        to={tool.path}
        className="flex items-start gap-3.5 rounded-lg px-3 py-3 pr-12 transition-colors hover:bg-sunken"
      >
        <ToolIcon name={tool.icon} size={21} className="mt-0.5 shrink-0 text-brand" />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 font-semibold">
            {t(tool.title)}
            {tool.isNew && <Badge>{t('Yeni')}</Badge>}
            {tool.isBeta && <Badge tone="warn">{t('Beta')}</Badge>}
          </span>
          <span className="block text-sm text-muted">{t(tool.description)}</span>
        </span>
      </Link>
      {/* Fareyle gezerken belirir; dokunmatik ekranda hep görünür */}
      <FavoriteButton
        tool={tool}
        className={`absolute top-2 right-1.5 ${
          isFavorite
            ? 'text-brand'
            : 'text-muted hover:text-ink pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100'
        }`}
      />
    </li>
  );
}

/** Favoriler ve son kullanılanlar; ikisi de boşsa hiç yer kaplamaz */
function Shortcuts() {
  const { favorites, recent } = useShortcuts();
  const groups = [
    { label: t('Favoriler'), ids: favorites, isRecent: false },
    { label: t('Son kullanılanlar'), ids: recent.filter((id) => !favorites.includes(id)), isRecent: true },
  ]
    .map((group) => ({ ...group, tools: group.ids.map(getToolById).filter((tool) => tool !== undefined) }))
    .filter((group) => group.tools.length > 0);
  if (groups.length === 0) return null;
  return (
    <section aria-label={t('Kısayollar')} className="mb-5 flex flex-col gap-3">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-wrap items-center gap-2">
          <h2 className="mr-1 text-sm font-semibold text-muted">{group.label}</h2>
          {group.tools.map((tool) => (
            <Link
              key={tool.id}
              to={tool.path}
              className="flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-1.5 text-sm font-medium hover:bg-sunken"
            >
              <ToolIcon name={tool.icon} size={16} className="text-brand" />
              {t(tool.title)}
            </Link>
          ))}
          {group.isRecent && (
            <button
              type="button"
              onClick={clearRecent}
              className="px-1 text-sm text-muted underline underline-offset-4 hover:text-ink"
            >
              {t('Temizle')}
            </button>
          )}
        </div>
      ))}
    </section>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategory | null>(null);

  const isSearching = query.trim() !== '';
  const results = isSearching ? searchTools(query).filter((tool) => !category || tool.category === category) : [];
  const groups = CATEGORIES.filter((id) => !category || id === category)
    .map((id) => ({ id, tools: tools.filter((tool) => tool.category === id) }))
    .filter((group) => group.tools.length > 0);

  const byColumn = COLUMNS.map((ids) => ids.flatMap((id) => groups.filter((group) => group.id === id)));
  // Aramada sütunlardan biri boş kalırsa kutular iki yana paylaştırılır
  const columns = byColumn.every((column) => column.length > 0)
    ? byColumn
    : [groups.filter((_, i) => i % 2 === 0), groups.filter((_, i) => i % 2 === 1)];
  const isFiltered = category !== null || isSearching;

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
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results.length > 0) navigate(results[0].path);
              }}
              placeholder={t('Araç ara, örneğin pdf böl')}
              autoComplete="off"
              className="knife-search"
            />
          </label>
        </div>
      </div>

      <div className="mt-6" aria-live="polite">
        {!isFiltered && (
          <>
            <HomeDrop />
            <Shortcuts />
          </>
        )}
        {isFiltered && (!isSearching || results.length > 0) && (
          <button
            type="button"
            onClick={reset}
            className="mb-4 text-sm font-medium text-muted underline underline-offset-4 hover:text-ink"
          >
            {t('Tüm araçları göster')}
          </button>
        )}
        {results.length > 0 && (
          <section aria-label={t('Arama sonuçları')} className="surface p-3">
            <ul className="grid sm:grid-cols-2">
              {results.map((tool) => (
                <ToolRow key={tool.id} tool={tool} />
              ))}
            </ul>
          </section>
        )}
        {/* Dar ekranda sütunlar kalkar, kutular çakıdaki sırayla dizilir */}
        {!isSearching && <div className={groups.length > 1 ? 'flex flex-col gap-5 md:grid md:grid-cols-2' : ''}>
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
        </div>}
        {isSearching && results.length === 0 && (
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

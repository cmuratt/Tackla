import { useState, type FC } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';

interface JsonTreeNodeProps {
  keyName?: string;
  value: unknown;
  isLast?: boolean;
  defaultExpanded?: boolean;
}

export const JsonTreeNode: FC<JsonTreeNodeProps> = ({
  keyName,
  value,
  isLast = true,
  defaultExpanded = true,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);

  if (value === null) {
    return (
      <div className="flex items-center gap-1 font-mono text-xs sm:text-sm py-0.5 leading-relaxed">
        {keyName !== undefined && (
          <span className="text-violet-300 font-semibold">"{keyName}": </span>
        )}
        <span className="text-rose-400 font-medium">null</span>
        {!isLast && <span className="text-slate-500">,</span>}
      </div>
    );
  }

  if (typeof value === 'boolean') {
    return (
      <div className="flex items-center gap-1 font-mono text-xs sm:text-sm py-0.5 leading-relaxed">
        {keyName !== undefined && (
          <span className="text-violet-300 font-semibold">"{keyName}": </span>
        )}
        <span className="text-amber-400 font-medium">{String(value)}</span>
        {!isLast && <span className="text-slate-500">,</span>}
      </div>
    );
  }

  if (typeof value === 'number') {
    return (
      <div className="flex items-center gap-1 font-mono text-xs sm:text-sm py-0.5 leading-relaxed">
        {keyName !== undefined && (
          <span className="text-violet-300 font-semibold">"{keyName}": </span>
        )}
        <span className="text-sky-300 font-medium">{value}</span>
        {!isLast && <span className="text-slate-500">,</span>}
      </div>
    );
  }

  if (typeof value === 'string') {
    return (
      <div className="flex items-start gap-1 font-mono text-xs sm:text-sm py-0.5 leading-relaxed break-all">
        {keyName !== undefined && (
          <span className="text-violet-300 font-semibold shrink-0">"{keyName}": </span>
        )}
        <span className="text-emerald-300">"{value}"</span>
        {!isLast && <span className="text-slate-500 shrink-0">,</span>}
      </div>
    );
  }

  if (Array.isArray(value)) {
    const itemCount = value.length;

    if (itemCount === 0) {
      return (
        <div className="flex items-center gap-1 font-mono text-xs sm:text-sm py-0.5 leading-relaxed">
          {keyName !== undefined && (
            <span className="text-violet-300 font-semibold">"{keyName}": </span>
          )}
          <span className="text-slate-400">[]</span>
          {!isLast && <span className="text-slate-500">,</span>}
        </div>
      );
    }

    return (
      <div className="flex flex-col font-mono text-xs sm:text-sm py-0.5 leading-relaxed">
        <div
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 cursor-pointer select-none text-[var(--text-secondary)] hover:text-white transition-colors"
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {keyName !== undefined && (
            <span className="text-violet-300 font-semibold">"{keyName}": </span>
          )}
          <span className="text-slate-400">[</span>
          {!isExpanded && (
            <span className="text-[11px] text-slate-500 px-1 rounded bg-white/5 border border-white/5 mx-1">
              {itemCount} {itemCount === 1 ? 'öğe' : 'öğe'}
            </span>
          )}
          {!isExpanded && <span className="text-slate-400">]</span>}
          {!isExpanded && !isLast && <span className="text-slate-500">,</span>}
        </div>

        {isExpanded && (
          <div className="pl-4 sm:pl-5 border-l border-white/10 ml-2 mt-0.5 flex flex-col">
            {value.map((item, idx) => (
              <JsonTreeNode
                key={idx}
                value={item}
                isLast={idx === itemCount - 1}
                defaultExpanded={defaultExpanded}
              />
            ))}
          </div>
        )}

        {isExpanded && (
          <div className="flex items-center text-slate-400">
            <span>]</span>
            {!isLast && <span className="text-slate-500">,</span>}
          </div>
        )}
      </div>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    const keyCount = entries.length;

    if (keyCount === 0) {
      return (
        <div className="flex items-center gap-1 font-mono text-xs sm:text-sm py-0.5 leading-relaxed">
          {keyName !== undefined && (
            <span className="text-violet-300 font-semibold">"{keyName}": </span>
          )}
          <span className="text-slate-400">{}</span>
          {!isLast && <span className="text-slate-500">,</span>}
        </div>
      );
    }

    return (
      <div className="flex flex-col font-mono text-xs sm:text-sm py-0.5 leading-relaxed">
        <div
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 cursor-pointer select-none text-[var(--text-secondary)] hover:text-white transition-colors"
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {keyName !== undefined && (
            <span className="text-violet-300 font-semibold">"{keyName}": </span>
          )}
          <span className="text-slate-400">&#123;</span>
          {!isExpanded && (
            <span className="text-[11px] text-slate-500 px-1 rounded bg-white/5 border border-white/5 mx-1">
              {keyCount} {keyCount === 1 ? 'alan' : 'alan'}
            </span>
          )}
          {!isExpanded && <span className="text-slate-400">&#125;</span>}
          {!isExpanded && !isLast && <span className="text-slate-500">,</span>}
        </div>

        {isExpanded && (
          <div className="pl-4 sm:pl-5 border-l border-white/10 ml-2 mt-0.5 flex flex-col">
            {entries.map(([k, v], idx) => (
              <JsonTreeNode
                key={k}
                keyName={k}
                value={v}
                isLast={idx === keyCount - 1}
                defaultExpanded={defaultExpanded}
              />
            ))}
          </div>
        )}

        {isExpanded && (
          <div className="flex items-center text-slate-400">
            <span>&#125;</span>
            {!isLast && <span className="text-slate-500">,</span>}
          </div>
        )}
      </div>
    );
  }

  return null;
};

interface JsonTreeViewProps {
  data: unknown;
}

export const JsonTreeView: FC<JsonTreeViewProps> = ({ data }) => {
  const [expandAllKey, setExpandAllKey] = useState<number>(0);
  const [defaultExpanded, setDefaultExpanded] = useState<boolean>(true);

  const handleExpandAll = () => {
    setDefaultExpanded(true);
    setExpandAllKey((prev) => prev + 1);
  };

  const handleCollapseAll = () => {
    setDefaultExpanded(false);
    setExpandAllKey((prev) => prev + 1);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Tree View Controls */}
      <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pb-2 border-b border-white/5">
        <span>Ağaç Görünümü (Tıklayarak açıp kapatabilirsiniz)</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExpandAll}
            className="hover:text-white transition-colors underline underline-offset-2"
          >
            Tümünü Genişlet
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="hover:text-white transition-colors underline underline-offset-2"
          >
            Tümünü Daralt
          </button>
        </div>
      </div>

      {/* Tree Content */}
      <div key={expandAllKey} className="overflow-x-auto select-text">
        <JsonTreeNode value={data} defaultExpanded={defaultExpanded} />
      </div>
    </div>
  );
};

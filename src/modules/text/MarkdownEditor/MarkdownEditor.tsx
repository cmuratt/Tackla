import { useState, useMemo, useRef, type FC, type ChangeEvent } from 'react';
import {
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  Code,
  Code2,
  List,
  ListOrdered,
  Link as LinkIcon,
  Table,
  Copy,
  Check,
  Download,
  FileDown,
  Trash2,
  RotateCcw,
  PenLine,
  Eye,
  FileText,
  Minus,
} from 'lucide-react';
import { marked } from 'marked';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';

const tool = getToolById('markdown-editor')!;

const SAMPLE_MARKDOWN = `# 🚀 Hoş Geldiniz: Tackla Markdown Düzenleyici

Bu araç ile **Markdown** metinlerinizi anında yazabilir, sağdaki panelde *canlı olarak* önizleyebilir ve tek tıkla **HTML** veya **.md** formatında dışa aktarabilirsiniz.

---

## ✨ Temel Özellikler

- **🔒 %100 İstemci Taraflı:** Verileriniz asla bir sunucuya gitmez, tüm işlemler tarayıcınızda gerçekleşir.
- **⚡ Canlı Önizleme:** Yazdığınız her karakter anında görselleştirilir.
- **🛠️ Hızlı Araç Çubuğu:** Başlıklar, kod blokları, tablolar ve listeler tek tıkla elinizin altında.

### 📝 Örnek Biçimlendirmeler

> "Sadelik, mükemmelliğin en son noktasıdır." — *Leonardo da Vinci*

Metin içerisinde \`satır içi kod\` veya aşağıdaki gibi zengin kod blokları kullanabilirsiniz:

\`\`\`javascript
// Tackla Markdown Editor
function parseContent(markdown) {
  console.log("Dönüştürülüyor...");
  return marked.parse(markdown);
}

parseContent("# Merhaba Dünya");
\`\`\`

### 📊 Karşılaştırma Tablosu

| Özellik | Tackla Editor | Diğer Editörler |
| :--- | :---: | :---: |
| Hız | ⚡ Anlık | Orta |
| Gizlilik | 🛡️ Tam Koruma | Değişken |
| HTML Dışa Aktarma | ✅ Dahili | Eklenti Gerekir |

### 📌 Yapılacaklar Listesi

- [x] Markdown araç çubuğunu hazırla
- [x] Canlı HTML önizleyiciyi bağla
- [x] HTML & MD kopyalama ve indirme özelliklerini tamamla
- [ ] Yeni harika içerikler üretmeye başla!

Daha fazla araç keşfetmek için [Tackla Ana Sayfası](/) bağlantısını ziyaret edebilirsiniz.
`;

export default function MarkdownEditor(): ReturnType<FC> {
  const [markdown, setMarkdown] = useState<string>(SAMPLE_MARKDOWN);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [copiedType, setCopiedType] = useState<'md' | 'html' | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  // Parse markdown into HTML
  const parsedHtml = useMemo<string>(() => {
    try {
      const result = marked.parse(markdown, { gfm: true, breaks: true });
      return typeof result === 'string' ? result : '';
    } catch {
      return '<p class="text-rose-400">Markdown işlenirken bir hata oluştu.</p>';
    }
  }, [markdown]);

  // Statistics
  const stats = useMemo(() => {
    const chars = markdown.length;
    const words = markdown.trim() === '' ? 0 : markdown.trim().split(/\s+/).length;
    const lines = markdown.split('\n').length;
    return { chars, words, lines };
  }, [markdown]);

  // Synchronize scrolling between textarea and line number gutter
  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  // Helper to wrap selected text or insert snippet
  const wrapSelection = (prefix: string, suffix: string = '', defaultText: string = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = markdown.substring(start, end);
    const textToInsert = selected || defaultText;
    const nextMarkdown =
      markdown.substring(0, start) + prefix + textToInsert + suffix + markdown.substring(end);

    setMarkdown(nextMarkdown);

    setTimeout(() => {
      textarea.focus();
      const newCursorStart = start + prefix.length;
      const newCursorEnd = newCursorStart + textToInsert.length;
      textarea.setSelectionRange(newCursorStart, newCursorEnd);
    }, 0);
  };

  // Helper to apply prefix to line (headings, blockquotes, lists)
  const applyLinePrefix = (prefix: string, defaultPlaceholder: string = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const lastNewline = markdown.lastIndexOf('\n', start - 1);
    const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;

    const selected = markdown.substring(lineStart, end);
    let transformed: string;

    if (selected.includes('\n')) {
      transformed = selected
        .split('\n')
        .map((line) => `${prefix}${line}`)
        .join('\n');
    } else {
      const lineContent = selected || defaultPlaceholder;
      transformed = `${prefix}${lineContent}`;
    }

    const nextMarkdown =
      markdown.substring(0, lineStart) + transformed + markdown.substring(end);
    setMarkdown(nextMarkdown);

    setTimeout(() => {
      textarea.focus();
      const newPos = start + prefix.length;
      textarea.setSelectionRange(newPos, newPos);
    }, 0);
  };

  // Action: Insert Code Block
  const handleInsertCodeBlock = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = markdown.substring(start, end) || '// Kodunuzu buraya yazın\nconsole.log("Hello Tackla!");';
    const snippet = `\`\`\`javascript\n${selected}\n\`\`\`\n`;
    const nextMarkdown = markdown.substring(0, start) + snippet + markdown.substring(end);

    setMarkdown(nextMarkdown);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + 14, start + 14 + selected.length);
    }, 0);
  };

  // Action: Insert Link
  const handleInsertLink = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = markdown.substring(start, end) || 'bağlantı metni';
    const snippet = `[${selected}](https://example.com)`;
    const nextMarkdown = markdown.substring(0, start) + snippet + markdown.substring(end);

    setMarkdown(nextMarkdown);
    setTimeout(() => {
      textarea.focus();
      const urlStart = start + selected.length + 3;
      const urlEnd = urlStart + 19;
      textarea.setSelectionRange(urlStart, urlEnd);
    }, 0);
  };

  // Action: Insert Table
  const handleInsertTable = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const snippet = `\n| Başlık 1 | Başlık 2 | Başlık 3 |\n| :--- | :--- | :--- |\n| Veri 1 | Veri 2 | Veri 3 |\n| Veri 4 | Veri 5 | Veri 6 |\n\n`;
    const nextMarkdown = markdown.substring(0, start) + snippet + markdown.substring(end);

    setMarkdown(nextMarkdown);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  // Action: Copy to clipboard
  const handleCopy = async (type: 'md' | 'html') => {
    const contentToCopy = type === 'md' ? markdown : parsedHtml;
    try {
      await navigator.clipboard.writeText(contentToCopy);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Fallback
    }
  };

  // Action: Download Markdown (.md)
  const handleDownloadMd = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'belge.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Action: Download HTML (.html)
  const handleDownloadHtml = () => {
    const fullHtml = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tackla — Markdown Çıktısı</title>
  <style>
    :root {
      color-scheme: dark;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      max-width: 820px;
      margin: 40px auto;
      padding: 0 24px;
      line-height: 1.7;
      background: #0a0a0f;
      color: #f0f0ff;
    }
    h1, h2, h3, h4 { color: #f5f3ff; margin-top: 1.5em; margin-bottom: 0.5em; font-weight: 600; }
    h1 { font-size: 2em; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.3em; }
    h2 { font-size: 1.5em; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.2em; }
    p { margin-bottom: 1.2em; color: #a0a0c0; }
    a { color: #a78bfa; text-decoration: underline; text-underline-offset: 3px; }
    blockquote {
      border-left: 4px solid #8b5cf6;
      background: rgba(139, 92, 246, 0.08);
      padding: 0.6em 1.2em;
      margin: 1.2em 0;
      border-radius: 0 8px 8px 0;
      color: #c4b5fd;
      font-style: italic;
    }
    blockquote p { margin: 0; color: inherit; }
    code {
      background: rgba(139, 92, 246, 0.16);
      color: #c4b5fd;
      padding: 0.2em 0.4em;
      border-radius: 4px;
      font-size: 85%;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    pre {
      background: #12121a;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
      padding: 1.2em;
      overflow-x: auto;
      margin: 1.2em 0;
    }
    pre code { background: transparent; padding: 0; color: #e2e8f0; }
    table { width: 100%; border-collapse: collapse; margin: 1.5em 0; font-size: 0.95em; }
    th, td { border: 1px solid rgba(255, 255, 255, 0.1); padding: 10px 14px; text-align: left; }
    th { background: rgba(255, 255, 255, 0.05); color: #ffffff; }
    tr:nth-child(even) td { background: rgba(255, 255, 255, 0.02); }
    ul, ol { padding-left: 1.5em; margin-bottom: 1.2em; color: #a0a0c0; }
    li { margin-bottom: 0.4em; }
    hr { border: none; border-top: 1px solid rgba(255, 255, 255, 0.1); margin: 2em 0; }
    img { max-width: 100%; border-radius: 8px; }
  </style>
</head>
<body>
  ${parsedHtml}
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'belge.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Clear text
  const handleClear = () => {
    setMarkdown('');
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Load sample text
  const handleLoadSample = () => {
    setMarkdown(SAMPLE_MARKDOWN);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const lineNumbers = useMemo(() => {
    const count = Math.max(stats.lines, 18);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [stats.lines]);

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-4">
        {/* Top Action Bar (Buttons) */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          {/* Left Group: Copy & Download */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleCopy('md')}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title="Ham Markdown metnini panoya kopyalar"
            >
              {copiedType === 'md' ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span className="text-emerald-400 font-medium">MD Kopyalandı!</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>Markdown Kopyala</span>
                </>
              )}
            </button>

            <button
              onClick={() => handleCopy('html')}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title="İşlenmiş HTML çıktısını panoya kopyalar"
            >
              {copiedType === 'html' ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span className="text-emerald-400 font-medium">HTML Kopyalandı!</span>
                </>
              ) : (
                <>
                  <Code2 size={14} />
                  <span>HTML Olarak Kopyala</span>
                </>
              )}
            </button>

            <div className="h-4 w-px bg-white/10 hidden sm:block" />

            <button
              onClick={handleDownloadMd}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title=".md dosyası olarak kaydet"
            >
              <Download size={14} />
              <span>İndir (.md)</span>
            </button>

            <button
              onClick={handleDownloadHtml}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title=".html dosyası olarak kaydet"
            >
              <FileDown size={14} />
              <span>İndir (.html)</span>
            </button>
          </div>

          {/* Right Group: Clear & Sample */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={handleLoadSample}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title="Örnek metni geri yükle"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Örnek Metin Yükle</span>
              <span className="sm:hidden">Örnek</span>
            </button>

            {markdown.length > 0 && (
              <button
                onClick={handleClear}
                className="btn-ghost text-xs sm:text-sm px-3 py-1.5 text-rose-400 hover:text-rose-300 hover:border-rose-500/40"
                title="Editör içeriğini temizle"
              >
                <Trash2 size={14} />
                <span>Temizle</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile View Switcher (Tabs) */}
        <div className="flex lg:hidden items-center p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <button
            onClick={() => setActiveTab('edit')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === 'edit'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <PenLine size={16} />
            Düzenle (Editor)
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === 'preview'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <Eye size={16} />
            Önizle (Preview)
          </button>
        </div>

        {/* Split Screen Container */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch min-h-[580px]">
          {/* ─── Left Panel: Markdown Input Area ─── */}
          <div
            className={`flex flex-col rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl transition-all ${
              activeTab === 'edit' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Formatting Toolbar */}
            <div className="flex items-center flex-wrap gap-1 p-2 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <button
                type="button"
                onClick={() => wrapSelection('**', '**', 'kalın metin')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Kalın (Ctrl+B / **)"
              >
                <Bold size={16} />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection('*', '*', 'italik metin')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="İtalik (Ctrl+I / *)"
              >
                <Italic size={16} />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection('~~', '~~', 'üstü çizili')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Üstü Çizili (~~)"
              >
                <Strikethrough size={16} />
              </button>

              <div className="h-4 w-px bg-white/10 mx-1" />

              <button
                type="button"
                onClick={() => applyLinePrefix('# ', 'Başlık 1')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Başlık 1 (#)"
              >
                <Heading1 size={16} />
              </button>
              <button
                type="button"
                onClick={() => applyLinePrefix('## ', 'Başlık 2')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Başlık 2 (##)"
              >
                <Heading2 size={16} />
              </button>
              <button
                type="button"
                onClick={() => applyLinePrefix('### ', 'Başlık 3')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Başlık 3 (###)"
              >
                <Heading3 size={16} />
              </button>

              <div className="h-4 w-px bg-white/10 mx-1" />

              <button
                type="button"
                onClick={() => wrapSelection('`', '`', 'kod')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Satır İçi Kod (`)"
              >
                <Code size={16} />
              </button>
              <button
                type="button"
                onClick={handleInsertCodeBlock}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Kod Bloğu (```)"
              >
                <Code2 size={16} />
              </button>

              <div className="h-4 w-px bg-white/10 mx-1" />

              <button
                type="button"
                onClick={() => applyLinePrefix('> ', 'Alıntı metni')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Alıntı Blok (>)"
              >
                <Quote size={16} />
              </button>
              <button
                type="button"
                onClick={() => applyLinePrefix('- ', 'Liste öğesi')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Sırasız Liste (-)"
              >
                <List size={16} />
              </button>
              <button
                type="button"
                onClick={() => applyLinePrefix('1. ', 'Sıralı liste')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Sıralı Liste (1.)"
              >
                <ListOrdered size={16} />
              </button>

              <div className="h-4 w-px bg-white/10 mx-1" />

              <button
                type="button"
                onClick={handleInsertLink}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Bağlantı Ekle ([])"
              >
                <LinkIcon size={16} />
              </button>
              <button
                type="button"
                onClick={handleInsertTable}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Tablo Ekle"
              >
                <Table size={16} />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection('\n---\n\n', '', '')}
                className="p-1.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                title="Yatay Çizgi (---)"
              >
                <Minus size={16} />
              </button>
            </div>

            {/* Editor Area with Line Numbers */}
            <div className="relative flex-1 flex overflow-hidden min-h-[460px]">
              {/* Line number gutter */}
              <div
                ref={gutterRef}
                className="hidden sm:block select-none overflow-hidden text-right py-3 pr-3 pl-2 font-mono text-xs text-[var(--text-muted)] bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] w-12 shrink-0 leading-6"
                aria-hidden="true"
              >
                {lineNumbers.map((num) => (
                  <div key={num} className="h-6 leading-6">
                    {num}
                  </div>
                ))}
              </div>

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                value={markdown}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setMarkdown(e.target.value)}
                onScroll={handleScroll}
                placeholder="Markdown içeriğinizi buraya yazın veya yukarıdaki araç çubuğunu kullanın..."
                spellCheck={false}
                className="flex-1 w-full h-full p-3 font-mono text-sm leading-6 bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none resize-none overflow-y-auto"
              />
            </div>

            {/* Bottom Status / Counter bar */}
            <div className="flex items-center justify-between px-3 py-2 text-xs text-[var(--text-muted)] bg-[var(--bg-secondary)] border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-3">
                <span>{stats.lines} satır</span>
                <span>•</span>
                <span>{stats.words} kelime</span>
                <span>•</span>
                <span>{stats.chars} karakter</span>
              </div>
              <div className="text-[11px] font-mono text-violet-400">GFM Destekli</div>
            </div>
          </div>

          {/* ─── Right Panel: Live HTML Preview ─── */}
          <div
            className={`flex flex-col rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl ${
              activeTab === 'preview' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Preview Header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                  Canlı Önizleme
                </span>
              </div>
              <span className="text-xs text-[var(--text-muted)]">HTML Görünümü</span>
            </div>

            {/* Rendered HTML Output */}
            <div className="flex-1 p-5 sm:p-6 overflow-y-auto min-h-[460px]">
              {markdown.trim().length === 0 ? (
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-3 text-[var(--text-muted)]">
                  <div className="w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                    <FileText size={24} />
                  </div>
                  <p className="text-sm">Önizlenecek bir içerik yok.</p>
                  <button
                    onClick={handleLoadSample}
                    className="btn-accent text-xs px-3 py-1.5"
                  >
                    Örnek Metin Yükle
                  </button>
                </div>
              ) : (
                <div
                  className="markdown-preview"
                  dangerouslySetInnerHTML={{ __html: parsedHtml }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}

import { isEnglish } from '../../../i18n';

const SAMPLE_TR = `# Hoş Geldiniz: Tackla Markdown Düzenleyici

Bu araç ile **Markdown** metinlerinizi anında yazabilir, sağdaki panelde *canlı olarak* önizleyebilir ve tek tıkla **HTML** veya **.md** formatında dışa aktarabilirsiniz.

---

## Temel Özellikler

- **%100 İstemci Taraflı:** Verileriniz asla bir sunucuya gitmez, tüm işlemler tarayıcınızda gerçekleşir.
- **Canlı Önizleme:** Yazdığınız her karakter anında görselleştirilir.
- **Hızlı Araç Çubuğu:** Başlıklar, kod blokları, tablolar ve listeler tek tıkla elinizin altında.

### Örnek Biçimlendirmeler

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

### Karşılaştırma Tablosu

| Özellik | Tackla Editor | Diğer Editörler |
| :--- | :---: | :---: |
| Hız | Anlık | Orta |
| Gizlilik | Tam Koruma | Değişken |
| HTML Dışa Aktarma | Dahili | Eklenti Gerekir |

### Yapılacaklar Listesi

- [x] Markdown araç çubuğunu hazırla
- [x] Canlı HTML önizleyiciyi bağla
- [x] HTML & MD kopyalama ve indirme özelliklerini tamamla
- [ ] Yeni harika içerikler üretmeye başla!

Daha fazla araç keşfetmek için [Tackla Ana Sayfası](/) bağlantısını ziyaret edebilirsiniz.
`;

const SAMPLE_EN = `# Welcome: Tackla Markdown Editor

Write **Markdown** here, preview it *live* in the panel on the right, and export it as **HTML** or **.md** with one click.

---

## Key Features

- **100% Client-Side:** Your data never goes to a server; everything happens in your browser.
- **Live Preview:** Every character you type is rendered instantly.
- **Quick Toolbar:** Headings, code blocks, tables and lists are one click away.

### Formatting Examples

> "Simplicity is the ultimate sophistication." — *Leonardo da Vinci*

You can use \`inline code\` or rich code blocks like this one:

\`\`\`javascript
// Tackla Markdown Editor
function parseContent(markdown) {
  console.log("Converting...");
  return marked.parse(markdown);
}

parseContent("# Hello World");
\`\`\`

### Comparison Table

| Feature | Tackla Editor | Other Editors |
| :--- | :---: | :---: |
| Speed | Instant | Medium |
| Privacy | Fully Protected | Varies |
| HTML Export | Built In | Needs a Plugin |

### To-Do List

- [x] Prepare the Markdown toolbar
- [x] Connect the live HTML preview
- [x] Finish HTML & MD copy and download
- [ ] Start writing something great!

Visit the [Tackla home page](/) to discover more tools.
`;

export const sampleMarkdown = () => (isEnglish() ? SAMPLE_EN : SAMPLE_TR);

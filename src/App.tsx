import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { ScrollToTop } from './components/layout/ScrollToTop';
import { PageLoader } from './components/common/Loaders';
import { applyTheme, usePreferences } from './config/preferences';
import { t } from './i18n';

// ─── Eagerly loaded pages ─────────────────────────────────────────────────────
import Dashboard from './pages/Dashboard';
import NotFound from './pages/NotFound';

// ─── Lazily loaded tool modules ───────────────────────────────────────────────
// ⚠️  AGENT RULE: When adding a new tool, add a new lazy import here
// and a matching <Route> inside the <Routes> block below.
// Path MUST match the `path` field in src/config/tools.ts.

const WordCounter = lazy(() => import('./modules/text/word-counter/WordCounter'));
const MarkdownEditor = lazy(() => import('./modules/text/MarkdownEditor/MarkdownEditor'));
const DiffChecker = lazy(() => import('./modules/text/DiffChecker/DiffChecker'));
const JsonFormatter = lazy(() => import('./modules/text/JsonFormatter/JsonFormatter'));
const TableViewer = lazy(() => import('./modules/text/TableViewer/TableViewer'));
const AgeCalculator = lazy(() => import('./modules/daily/age-calculator/AgeCalculator'));
const GpaCalculator = lazy(() => import('./modules/daily/GpaCalculator/GpaCalculator'));
const QrTool = lazy(() => import('./modules/daily/QrTool/QrTool'));
const PdfMergeSplit = lazy(() => import('./modules/pdf/PdfMergeSplit/PdfMergeSplit'));
const ImageToPdf = lazy(() => import('./modules/pdf/ImageToPdf/ImageToPdf'));
const PdfToImage = lazy(() => import('./modules/pdf/PdfToImage/PdfToImage'));
const ImageConverter = lazy(() => import('./modules/image/ImageConverter/ImageConverter'));
const ImageEditor = lazy(() => import('./modules/image/ImageEditor/ImageEditor'));
const MediaInfo = lazy(() => import('./modules/media/media-info/MediaInfo'));
const ImageText = lazy(() => import('./modules/image/ImageText/ImageText'));
const ImageBlur = lazy(() => import('./modules/image/ImageBlur/ImageBlur'));
const ImageCollage = lazy(() => import('./modules/image/ImageCollage/ImageCollage'));
const PassportPhoto = lazy(() => import('./modules/image/PassportPhoto/PassportPhoto'));
const PdfCrop = lazy(() => import('./modules/pdf/PdfCrop/PdfCrop'));
const PdfPages = lazy(() => import('./modules/pdf/PdfPages/PdfPages'));
const PdfStamp = lazy(() => import('./modules/pdf/PdfStamp/PdfStamp'));
const Recorder = lazy(() => import('./modules/media/Recorder/Recorder'));
const UnitConverter = lazy(() => import('./modules/daily/UnitConverter/UnitConverter'));
const PasswordGenerator = lazy(() => import('./modules/daily/PasswordGenerator/PasswordGenerator'));
const BmiCalculator = lazy(() => import('./modules/daily/BmiCalculator/BmiCalculator'));
const DateCalculator = lazy(() => import('./modules/daily/DateCalculator/DateCalculator'));
const Stopwatch = lazy(() => import('./modules/daily/Stopwatch/Stopwatch'));
const Raffle = lazy(() => import('./modules/daily/Raffle/Raffle'));
const SpinWheel = lazy(() => import('./modules/daily/SpinWheel/SpinWheel'));
const PdfCompress = lazy(() => import('./modules/pdf/PdfCompress/PdfCompress'));
const AudioEditor = lazy(() => import('./modules/media/AudioEditor/AudioEditor'));
const VideoToAudio = lazy(() => import('./modules/media/VideoToAudio/VideoToAudio'));
const VideoToGif = lazy(() => import('./modules/media/VideoToGif/VideoToGif'));
const AudioToText = lazy(() => import('./modules/media/AudioToText/AudioToText'));
const VideoEditor = lazy(() => import('./modules/media/VideoEditor/VideoEditor'));
const ExcelToPdf = lazy(() => import('./modules/pdf/ExcelToPdf/ExcelToPdf'));
const ImageOcr = lazy(() => import('./modules/image/ImageOcr/ImageOcr'));
const BackgroundRemover = lazy(() => import('./modules/image/BackgroundRemover/BackgroundRemover'));
const ImageUpscaler = lazy(() => import('./modules/image/ImageUpscaler/ImageUpscaler'));
const WordToPdf = lazy(() => import('./modules/pdf/WordToPdf/WordToPdf'));
const PdfToOffice = lazy(() => import('./modules/pdf/PdfToOffice/PdfToOffice'));
const PowerPointToPdf = lazy(() => import('./modules/pdf/PowerPointToPdf/PowerPointToPdf'));
const ObjectRemover = lazy(() => import('./modules/image/ObjectRemover/ObjectRemover'));
const PdfEdit = lazy(() => import('./modules/pdf/PdfEdit/PdfEdit'));
const PdfPassword = lazy(() => import('./modules/pdf/PdfPassword/PdfPassword'));
const DocScan = lazy(() => import('./modules/pdf/DocScan/DocScan'));
const PdfOcr = lazy(() => import('./modules/pdf/PdfOcr/PdfOcr'));
const CvBuilder = lazy(() => import('./modules/daily/CvBuilder/CvBuilder'));

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  const { theme, lang } = usePreferences(); // dil değişince bütün ağaç yeniden çizilir

  useEffect(() => applyTheme(theme), [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t('Tackla: Tarayıcınızda Çalışan Ücretsiz Araçlar');
  }, [lang]);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ScrollToTop />
      <div className="flex flex-col min-h-screen">
        <Header />

        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Dashboard */}
            <Route path="/" element={<Dashboard />} />

            {/* ── Text tools ── */}
            <Route path="/tools/word-counter" element={<WordCounter />} />
            <Route path="/tools/markdown-editor" element={<MarkdownEditor />} />
            <Route path="/tools/diff-checker" element={<DiffChecker />} />
            <Route path="/tools/json-formatter" element={<JsonFormatter />} />
            <Route path="/tools/table-viewer" element={<TableViewer />} />

            {/* ── Daily tools ── */}
            <Route path="/tools/age-calculator" element={<AgeCalculator />} />
            <Route path="/tools/gpa-calculator" element={<GpaCalculator />} />
            <Route path="/tools/qr-tool" element={<QrTool />} />

            {/* ── PDF tools ── */}
            <Route path="/tools/pdf-merger" element={<PdfMergeSplit />} />
            <Route path="/tools/image-to-pdf" element={<ImageToPdf />} />
            <Route path="/tools/pdf-to-image" element={<PdfToImage />} />

            {/* ── Image tools ── */}
            <Route path="/tools/image-converter" element={<ImageConverter />} />
            <Route path="/tools/image-resizer" element={<ImageEditor />} />
            <Route path="/tools/image-editor" element={<ImageEditor />} />

            {/* ── Media tools ── */}
            <Route path="/tools/media-info" element={<MediaInfo />} />
            <Route path="/tools/image-text" element={<ImageText />} />
            <Route path="/tools/image-blur" element={<ImageBlur />} />
            <Route path="/tools/image-collage" element={<ImageCollage />} />
            <Route path="/tools/passport-photo" element={<PassportPhoto />} />
            <Route path="/tools/pdf-crop" element={<PdfCrop />} />
            <Route path="/tools/pdf-pages" element={<PdfPages />} />
            <Route path="/tools/pdf-stamp" element={<PdfStamp />} />
            <Route path="/tools/recorder" element={<Recorder />} />
            <Route path="/tools/unit-converter" element={<UnitConverter />} />
            <Route path="/tools/password-generator" element={<PasswordGenerator />} />
            <Route path="/tools/bmi-calculator" element={<BmiCalculator />} />
            <Route path="/tools/date-calculator" element={<DateCalculator />} />
            <Route path="/tools/stopwatch" element={<Stopwatch />} />
            <Route path="/tools/raffle" element={<Raffle />} />
            <Route path="/tools/spin-wheel" element={<SpinWheel />} />
            <Route path="/tools/pdf-compress" element={<PdfCompress />} />
            <Route path="/tools/audio-editor" element={<AudioEditor />} />
            <Route path="/tools/video-to-audio" element={<VideoToAudio />} />
            <Route path="/tools/video-to-gif" element={<VideoToGif />} />
            <Route path="/tools/audio-to-text" element={<AudioToText />} />
            <Route path="/tools/video-editor" element={<VideoEditor />} />
            <Route path="/tools/excel-to-pdf" element={<ExcelToPdf />} />
            <Route path="/tools/image-ocr" element={<ImageOcr />} />
            <Route path="/tools/background-remover" element={<BackgroundRemover />} />
            <Route path="/tools/image-upscaler" element={<ImageUpscaler />} />
            <Route path="/tools/word-to-pdf" element={<WordToPdf />} />
            <Route path="/tools/pdf-to-office" element={<PdfToOffice />} />
            <Route path="/tools/powerpoint-to-pdf" element={<PowerPointToPdf />} />
            <Route path="/tools/object-remover" element={<ObjectRemover />} />
            <Route path="/tools/pdf-edit" element={<PdfEdit />} />
            <Route path="/tools/pdf-password" element={<PdfPassword />} />
            <Route path="/tools/document-scanner" element={<DocScan />} />
            <Route path="/tools/pdf-ocr" element={<PdfOcr />} />
            <Route path="/tools/cv-builder" element={<CvBuilder />} />
            {/* 404 catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>

        <Footer />
      </div>
    </BrowserRouter>
  );
}

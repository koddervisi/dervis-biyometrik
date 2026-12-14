import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { Eye, SlidersHorizontal } from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { PreviewStage } from './components/PreviewStage';
import { TopBar } from './components/TopBar';
import {
  BACKGROUND_OPTIONS,
  DEFAULT_TONE,
  DEFAULT_TRANSFORM,
  PRESET_MAP,
} from './data/presets';
import type {
  BackgroundId,
  BgRemovalState,
  LoadedPhoto,
  PresetId,
  PreviewTab,
  SheetCount,
  SheetFormat,
  ToneState,
  TransformState,
} from './types/photo';
import { removePhotoBackground } from './utils/backgroundRemoval';
import { evaluateCompliance, getSupportedSheetCounts } from './utils/biometric';
import {
  computeSmartAutoCenter,
  downloadPrintSheetFile,
  downloadSingleBiometricPng,
} from './utils/render';

const INITIAL_BG_REMOVAL: BgRemovalState = {
  status: 'idle',
  percent: 0,
  stage: '',
  error: null,
};

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel tarayıcıda açılamadı.'));
    img.src = url;
  });
}

export function App() {
  const prefersReduced = useReducedMotion();
  const [photo, setPhoto] = useState<LoadedPhoto | null>(null);
  const [presetId, setPresetId] = useState<PresetId>('tr-biometric');
  const [bgId, setBgId] = useState<BackgroundId>('white');
  const [transform, setTransform] = useState<TransformState>(DEFAULT_TRANSFORM);
  const [tone, setTone] = useState<ToneState>(DEFAULT_TONE);
  const [showGuides, setShowGuides] = useState(true);
  const [showOriginal, setShowOriginal] = useState(false);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('single');
  const [sheetCount, setSheetCount] = useState<SheetCount>(4);
  const [sheetFormat, setSheetFormat] = useState<SheetFormat>('jpg');
  const [bgRemoval, setBgRemoval] = useState<BgRemovalState>(INITIAL_BG_REMOVAL);
  const [bgWhiteness, setBgWhiteness] = useState(0);
  const [exportState, setExportState] = useState<'idle' | 'single' | 'sheet' | 'done'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<'controls' | 'preview'>('controls');

  const statusTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const photoRef = useRef<LoadedPhoto | null>(null);

  useEffect(() => {
    photoRef.current = photo;
  }, [photo]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      if (exportTimerRef.current) window.clearTimeout(exportTimerRef.current);
      if (photoRef.current?.originalUrl) URL.revokeObjectURL(photoRef.current.originalUrl);
      if (photoRef.current?.cutoutUrl) URL.revokeObjectURL(photoRef.current.cutoutUrl);
    };
  }, []);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatusMessage(null), 3400);
  }, []);

  const preset = PRESET_MAP[presetId];
  const bgOption = useMemo(
    () => BACKGROUND_OPTIONS.find((b) => b.id === bgId) ?? BACKGROUND_OPTIONS[0],
    [bgId],
  );

  const handlePresetChange = (nextId: PresetId) => {
    setPresetId(nextId);
    const nextPreset = PRESET_MAP[nextId];
    const supported = getSupportedSheetCounts(nextPreset);
    setSheetCount(
      supported.includes(nextPreset.defaultSheetCount)
        ? nextPreset.defaultSheetCount
        : supported[0],
    );
  };

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        flashStatus('Lütfen JPG, PNG veya WebP fotoğraf seçin');
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await loadHtmlImage(objectUrl);
        setPhoto((prev) => {
          if (prev?.originalUrl) URL.revokeObjectURL(prev.originalUrl);
          if (prev?.cutoutUrl) URL.revokeObjectURL(prev.cutoutUrl);
          return {
            fileName: file.name,
            originalUrl: objectUrl,
            originalImage: img,
            cutoutUrl: null,
            cutoutImage: null,
            width: img.naturalWidth,
            height: img.naturalHeight,
          };
        });
        setTransform(DEFAULT_TRANSFORM);
        setTone(DEFAULT_TONE);
        setShowOriginal(false);
        setBgRemoval(INITIAL_BG_REMOVAL);
        flashStatus('Fotoğraf cihazınızda açıldı');
      } catch {
        URL.revokeObjectURL(objectUrl);
        flashStatus('Fotoğraf okunamadı');
      }
    },
    [flashStatus],
  );

  const handleClearPhoto = () => {
    setPhoto((prev) => {
      if (prev?.originalUrl) URL.revokeObjectURL(prev.originalUrl);
      if (prev?.cutoutUrl) URL.revokeObjectURL(prev.cutoutUrl);
      return null;
    });
    setTransform(DEFAULT_TRANSFORM);
    setTone(DEFAULT_TONE);
    setShowOriginal(false);
    setBgRemoval(INITIAL_BG_REMOVAL);
    setBgWhiteness(0);
    flashStatus('Stüdyo temizlendi');
  };

  const handleRunBgRemoval = async () => {
    if (!photo || bgRemoval.status === 'running') return;
    setBgRemoval({
      status: 'running',
      percent: 4,
      stage: 'Yapay zeka motoru başlatılıyor…',
      error: null,
    });

    try {
      const resultBlob = await removePhotoBackground(photo.originalUrl, ({ percent, stage }) => {
        setBgRemoval({ status: 'running', percent, stage, error: null });
      });
      const cutoutUrl = URL.createObjectURL(resultBlob);
      const cutoutImg = await loadHtmlImage(cutoutUrl);

      setPhoto((prev) => {
        if (!prev) {
          URL.revokeObjectURL(cutoutUrl);
          return null;
        }
        if (prev.cutoutUrl) URL.revokeObjectURL(prev.cutoutUrl);
        return { ...prev, cutoutUrl, cutoutImage: cutoutImg };
      });

      setShowOriginal(false);
      setBgRemoval({
        status: 'done',
        percent: 100,
        stage: 'Arka plan temizlendi',
        error: null,
      });
      // Automatically snap the isolated portrait cleanly into the face guides
      setTransform(computeSmartAutoCenter(cutoutImg, preset, true));
      flashStatus('Arka plan cihazınızda temizlendi');
    } catch (err) {
      console.error('AI background removal failed:', err);
      const msg =
        err instanceof Error && err.message
          ? `Arka plan silinemedi: ${err.message}`
          : 'Arka plan silinemedi. İnternet bağlantısını (ilk model indirimi için) veya WebAssembly desteğini kontrol edin.';
      setBgRemoval({ status: 'error', percent: 0, stage: '', error: msg });
    }
  };

  const handleAutoCenter = () => {
    if (!photo) return;
    const img = photo.cutoutImage ?? photo.originalImage;
    const next = computeSmartAutoCenter(img, preset, Boolean(photo.cutoutImage));
    setTransform(next);
    flashStatus(photo.cutoutImage ? 'Kişi kılavuza göre ortalandı' : 'Kadraj ortalandı');
  };

  const handleResetAdjustments = () => {
    setTransform(DEFAULT_TRANSFORM);
    setTone(DEFAULT_TONE);
    flashStatus('Hizalama ve ton sıfırlandı');
  };

  const handleDownloadSingle = async () => {
    if (!photo || exportState === 'single' || exportState === 'sheet') return;
    setExportState('single');
    try {
      await downloadSingleBiometricPng({
        image: photo.cutoutImage ?? photo.originalImage,
        preset,
        transform,
        tone,
        backgroundHex: bgOption.hex,
        fileName: photo.fileName,
      });
      setExportState('done');
      flashStatus(`300 DPI tekil PNG indirildi (${preset.widthPx}×${preset.heightPx} px)`);
      if (exportTimerRef.current) window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = window.setTimeout(() => setExportState('idle'), 2000);
    } catch (err) {
      console.error('Single PNG export failed:', err);
      setExportState('idle');
      flashStatus('PNG oluşturulamadı');
    }
  };

  const handleDownloadSheet = async () => {
    if (!photo || exportState === 'single' || exportState === 'sheet') return;
    setExportState('sheet');
    try {
      await downloadPrintSheetFile({
        image: photo.cutoutImage ?? photo.originalImage,
        preset,
        transform,
        tone,
        backgroundHex: bgOption.hex,
        count: sheetCount,
        format: sheetFormat,
        fileName: photo.fileName,
      });
      setExportState('done');
      flashStatus(`10×15 cm 300 DPI ${sheetFormat.toUpperCase()} baskı şablonu indirildi`);
      if (exportTimerRef.current) window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = window.setTimeout(() => setExportState('idle'), 2000);
    } catch (err) {
      console.error('Print sheet export failed:', err);
      setExportState('idle');
      flashStatus('Baskı şablonu oluşturulamadı');
    }
  };

  const compliance = useMemo(() => {
    if (!photo) return null;
    return evaluateCompliance({
      imgW: photo.width,
      imgH: photo.height,
      preset,
      transform,
      hasCutout: Boolean(photo.cutoutImage),
      bgOption,
      bgWhiteness,
    });
  }, [photo, preset, transform, bgOption, bgWhiteness]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-[#F6F5F1] text-[#141413]">
        <TopBar
          hasPhoto={Boolean(photo)}
          onUploadFile={handleUploadFile}
          onClearPhoto={handleClearPhoto}
          onDownloadSingle={handleDownloadSingle}
          onDownloadSheet={handleDownloadSheet}
          exportState={exportState}
          sheetFormat={sheetFormat}
          statusMessage={statusMessage}
        />

        {/* Mobile / Tablet Pane Switcher */}
        <div className="flex border-b border-[#E4E2DA] bg-[#FAF9F6] p-1.5 lg:hidden">
          {(
            [
              { id: 'controls', label: 'Ayarlar', icon: SlidersHorizontal },
              { id: 'preview', label: 'Stüdyo Önizleme', icon: Eye },
            ] as const
          ).map((pane) => {
            const Icon = pane.icon;
            const active = mobilePane === pane.id;
            return (
              <button
                key={pane.id}
                type="button"
                onClick={() => setMobilePane(pane.id)}
                className={`relative z-10 flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md py-1.5 text-[12.5px] font-medium transition-[color] duration-150 ${
                  active ? 'text-[#141413]' : 'text-[#6B6A65]'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="mobile-pane-pill"
                    transition={
                      prefersReduced
                        ? { duration: 0.1 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="absolute inset-0 -z-10 rounded-md bg-white shadow-[0_1px_2px_rgba(20,20,19,0.08)]"
                  />
                ) : null}
                <Icon className="h-3.5 w-3.5" />
                <span>{pane.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Split Studio */}
        <main className="mx-auto grid w-full max-w-[1680px] flex-1 grid-cols-1 lg:h-[calc(100dvh-56px)] lg:grid-cols-[minmax(400px,465px)_1fr] lg:overflow-hidden">
          <div
            className={`${
              mobilePane === 'controls' ? 'block' : 'hidden'
            } h-full overflow-hidden lg:block`}
          >
            <ControlPanel
              photo={photo}
              presetId={presetId}
              onPresetChange={handlePresetChange}
              bgId={bgId}
              onBgChange={setBgId}
              transform={transform}
              onTransformChange={setTransform}
              tone={tone}
              onToneChange={setTone}
              showGuides={showGuides}
              onToggleGuides={() => setShowGuides((v) => !v)}
              showOriginal={showOriginal}
              onToggleOriginal={setShowOriginal}
              bgRemoval={bgRemoval}
              onRunBgRemoval={handleRunBgRemoval}
              onAutoCenter={handleAutoCenter}
              onResetAdjustments={handleResetAdjustments}
              onUploadFile={handleUploadFile}
              compliance={compliance}
            />
          </div>

          <div
            className={`${
              mobilePane === 'preview' ? 'block' : 'hidden'
            } h-full overflow-hidden lg:block`}
          >
            <PreviewStage
              photo={photo}
              preset={preset}
              backgroundHex={bgOption.hex}
              transform={transform}
              onTransformChange={setTransform}
              tone={tone}
              showGuides={showGuides}
              onToggleGuides={() => setShowGuides((v) => !v)}
              showOriginal={showOriginal}
              onToggleOriginal={setShowOriginal}
              activeTab={previewTab}
              onTabChange={setPreviewTab}
              sheetCount={sheetCount}
              onSheetCountChange={setSheetCount}
              sheetFormat={sheetFormat}
              onSheetFormatChange={setSheetFormat}
              onUploadFile={handleUploadFile}
              onWhitenessMeasured={setBgWhiteness}
            />
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

export default App;

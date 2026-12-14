import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Eye,
  EyeOff,
  Grid2x2,
  ImagePlus,
  Move,
  ScanFace,
  SplitSquareHorizontal,
} from 'lucide-react';
import type {
  LoadedPhoto,
  PhotoPreset,
  PreviewTab,
  SheetCount,
  SheetFormat,
  ToneState,
  TransformState,
} from '../types/photo';
import { computeSheetLayout, getSupportedSheetCounts } from '../utils/biometric';
import {
  measureBorderWhiteness,
  renderBiometricCanvas,
  renderPrintSheetCanvas,
} from '../utils/render';

interface PreviewStageProps {
  photo: LoadedPhoto | null;
  preset: PhotoPreset;
  backgroundHex: string;
  transform: TransformState;
  onTransformChange: (next: TransformState) => void;
  tone: ToneState;
  showGuides: boolean;
  onToggleGuides: () => void;
  showOriginal: boolean;
  onToggleOriginal: (val: boolean) => void;
  activeTab: PreviewTab;
  onTabChange: (tab: PreviewTab) => void;
  sheetCount: SheetCount;
  onSheetCountChange: (count: SheetCount) => void;
  sheetFormat: SheetFormat;
  onSheetFormatChange: (format: SheetFormat) => void;
  onUploadFile: (file: File) => void;
  onWhitenessMeasured: (percent: number) => void;
}

const SPRING_PILL = { type: 'spring' as const, stiffness: 460, damping: 34 };

export function PreviewStage({
  photo,
  preset,
  backgroundHex,
  transform,
  onTransformChange,
  tone,
  showGuides,
  onToggleGuides,
  showOriginal,
  onToggleOriginal,
  activeTab,
  onTabChange,
  sheetCount,
  onSheetCountChange,
  sheetFormat,
  onSheetFormatChange,
  onUploadFile,
  onWhitenessMeasured,
}: PreviewStageProps) {
  const prefersReduced = useReducedMotion();
  const singleCanvasRef = useRef<HTMLCanvasElement>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    rectW: number;
    rectH: number;
  } | null>(null);

  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [isFileDropOver, setIsFileDropOver] = useState(false);

  const supportedCounts = useMemo(() => getSupportedSheetCounts(preset), [preset]);
  const sheetLayout = useMemo(
    () => computeSheetLayout(preset, sheetCount),
    [preset, sheetCount],
  );

  // Active image: when comparing original, render original image without cutout or tone edits
  const activeImage = useMemo(() => {
    if (!photo) return null;
    if (showOriginal) return photo.originalImage;
    return photo.cutoutImage ?? photo.originalImage;
  }, [photo, showOriginal]);

  // Render live single canvas + measure border whiteness
  useEffect(() => {
    if (!photo || !activeImage) return;
    const singleCanvas = singleCanvasRef.current;
    if (singleCanvas) {
      const activeTone = showOriginal ? { brightness: 0, contrast: 0 } : tone;
      const activeBg = showOriginal ? '#FFFFFF' : backgroundHex;
      renderBiometricCanvas(
        singleCanvas,
        activeImage,
        preset.widthPx,
        preset.heightPx,
        transform,
        activeTone,
        activeBg,
      );
      if (!showOriginal) {
        onWhitenessMeasured(measureBorderWhiteness(singleCanvas));
      }
    }
  }, [photo, activeImage, preset, transform, tone, backgroundHex, showOriginal, activeTab, onWhitenessMeasured]);

  // Render 10x15 cm print sheet canvas whenever on sheet tab
  useEffect(() => {
    if (!photo || activeTab !== 'sheet') return;
    const sheetCanvas = sheetCanvasRef.current;
    if (!sheetCanvas) return;

    const biometricImg = photo.cutoutImage ?? photo.originalImage;
    const offSingle = document.createElement('canvas');
    renderBiometricCanvas(
      offSingle,
      biometricImg,
      preset.widthPx,
      preset.heightPx,
      transform,
      tone,
      backgroundHex,
    );
    onWhitenessMeasured(measureBorderWhiteness(offSingle));
    // Preview at 0.5 scale (600x900 or 900x600) for crisp & fast rendering
    renderPrintSheetCanvas(sheetCanvas, offSingle, preset, sheetCount, 0.5);
  }, [photo, activeTab, preset, transform, tone, backgroundHex, sheetCount, onWhitenessMeasured]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!photo || showOriginal) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: transform.offsetX,
      origOffsetY: transform.offsetY,
      rectW: rect.width,
      rectH: rect.height,
    };
    setIsDraggingPhoto(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = (e.clientX - drag.startX) / drag.rectW;
    const dy = (e.clientY - drag.startY) / drag.rectH;
    onTransformChange({
      ...transform,
      offsetX: Number(Math.max(-0.85, Math.min(0.85, drag.origOffsetX + dx)).toFixed(4)),
      offsetY: Number(Math.max(-0.85, Math.min(0.85, drag.origOffsetY + dy)).toFixed(4)),
    });
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsDraggingPhoto(false);
    }
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!photo || showOriginal) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    const nextZoom = Number(Math.max(0.6, Math.min(2.6, transform.zoom + delta)).toFixed(2));
    if (nextZoom !== transform.zoom) {
      onTransformChange({ ...transform, zoom: nextZoom });
    }
  };

  const handleStageDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsFileDropOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const aspectRatio = `${preset.widthMm} / ${preset.heightMm}`;
  const sheetAspectRatio = `${sheetLayout.sheetW} / ${sheetLayout.sheetH}`;

  return (
    <section
      aria-label="Stüdyo önizleme alanı"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isFileDropOver) setIsFileDropOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsFileDropOver(false);
      }}
      onDrop={handleStageDrop}
      className="relative flex h-full flex-col overflow-hidden bg-[#ECEAE2]"
      style={{
        backgroundImage:
          'radial-gradient(rgba(20, 20, 19, 0.06) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Stage Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEDBD1] bg-[#F6F5F1]/90 px-4 py-2.5 backdrop-blur-xs">
        {/* Tabs: Single Preview vs 10x15 Print Sheet */}
        <div
          role="tablist"
          aria-label="Önizleme modu"
          className="relative flex items-center rounded-md border border-[#E4E2DA] bg-[#ECEAE2] p-0.5"
        >
          {(
            [
              { id: 'single', label: 'Tekli Önizleme', icon: ScanFace },
              { id: 'sheet', label: '10×15 Baskı Kağıdı', icon: Grid2x2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`relative z-10 flex cursor-pointer items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-[12px] font-semibold transition-[color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E] ${
                  active ? 'text-[#141413]' : 'text-[#6B6A65] hover:text-[#141413]'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="preview-tab-pill"
                    transition={prefersReduced ? { duration: 0.1 } : SPRING_PILL}
                    className="absolute inset-0 -z-10 rounded-[4px] bg-white shadow-[0_1px_2px_rgba(20,20,19,0.08)]"
                  />
                ) : null}
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Contextual Controls */}
        {activeTab === 'single' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleGuides}
              aria-pressed={showGuides}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                showGuides
                  ? 'border-[#0F766E]/40 bg-[#0F766E]/10 text-[#0F766E]'
                  : 'border-[#E4E2DA] bg-white text-[#575652] hover:text-[#141413]'
              }`}
            >
              {showGuides ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>Yüz Kılavuzu</span>
            </button>

            {photo ? (
              <button
                type="button"
                onClick={() => onToggleOriginal(!showOriginal)}
                aria-pressed={showOriginal}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  showOriginal
                    ? 'border-[#141413] bg-[#141413] text-[#F6F5F1]'
                    : 'border-[#E4E2DA] bg-white text-[#575652] hover:text-[#141413]'
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
                <span>{showOriginal ? 'Orijinal Gösteriliyor' : 'Orijinalle Karşılaştır'}</span>
              </button>
            ) : null}

            <span className="hidden rounded border border-[#E4E2DA] bg-white px-2 py-1 font-mono-tech text-[11px] text-[#575652] sm:inline-block">
              {preset.widthMm}×{preset.heightMm} mm · {preset.widthPx}×{preset.heightPx} px · 300 DPI
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {/* 4'lü / 6'lı selector */}
            <div
              role="group"
              aria-label="Fotoğraf adedi"
              className="flex items-center rounded-md border border-[#E4E2DA] bg-white p-0.5"
            >
              {([4, 6] as const).map((cnt) => {
                const supported = supportedCounts.includes(cnt);
                const active = sheetLayout.slots.length === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    disabled={!supported}
                    aria-pressed={active}
                    onClick={() => onSheetCountChange(cnt)}
                    title={
                      supported
                        ? `10×15 cm kağıda ${cnt}'lü dizilim`
                        : `${preset.widthMm}×${preset.heightMm} mm ölçüde 10×15 kağıda birebir en fazla 4 adet sığar`
                    }
                    className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                      active
                        ? 'bg-[#0F766E] text-white'
                        : 'text-[#575652] hover:text-[#141413]'
                    }`}
                  >
                    {cnt}&apos;lü
                  </button>
                );
              })}
            </div>

            {/* PNG / JPG selector */}
            <div
              role="group"
              aria-label="Baskı şablonu dosya formatı"
              className="flex items-center rounded-md border border-[#E4E2DA] bg-white p-0.5"
            >
              {(['jpg', 'png'] as const).map((fmt) => {
                const active = sheetFormat === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSheetFormatChange(fmt)}
                    className={`cursor-pointer rounded-[4px] px-2.5 py-1 font-mono-tech text-[11px] font-semibold uppercase transition-colors ${
                      active
                        ? 'bg-[#141413] text-[#F6F5F1]'
                        : 'text-[#575652] hover:text-[#141413]'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Stage Surface */}
      <div className="flex flex-1 flex-col items-center overflow-auto p-4 lg:p-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onUploadFile(file);
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        {!photo ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`paper-shadow my-auto flex w-full max-w-[390px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-[#FAF9F6] px-7 py-12 text-center transition-[border-color,transform,background-color] duration-150 hover:border-[#0F766E] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E] ${
              isFileDropOver ? 'scale-[1.01] border-[#0F766E] bg-white' : 'border-[#D3D0C5]'
            }`}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E4E2DA] bg-white text-[#0F766E] shadow-xs">
              <ImagePlus className="h-7 w-7" />
            </div>
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#141413]">
              Fotoğrafınızı Yükleyerek Başlayın
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#575652]">
              Arka planı tek tıkla tarayıcınızda saf beyaza çevirin, yüz kılavuzuna oturtun ve 300 DPI olarak filigransız indirin.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 font-mono-tech text-[11px] text-[#6B6A65]">
              <span className="rounded border border-[#E4E2DA] bg-white px-2 py-0.5">50×60 mm</span>
              <span className="rounded border border-[#E4E2DA] bg-white px-2 py-0.5">35×45 mm</span>
              <span className="rounded border border-[#E4E2DA] bg-white px-2 py-0.5">45×60 mm</span>
              <span className="rounded border border-[#0F766E]/25 bg-[#0F766E]/8 px-2 py-0.5 text-[#0F766E]">
                10×15 Baskı
              </span>
            </div>
          </div>
        ) : activeTab === 'single' ? (
          <div className="my-auto flex flex-col items-center">
            {/* Interactive Single Photo Frame */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              style={{ aspectRatio }}
              className={`paper-shadow relative w-[min(78vw,380px)] max-h-[calc(100dvh-215px)] select-none overflow-hidden rounded-[4px] bg-white ring-1 ring-[#141413]/12 touch-none ${
                showOriginal
                  ? 'cursor-default'
                  : isDraggingPhoto
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
              }`}
            >
              <canvas
                ref={singleCanvasRef}
                className="block h-full w-full"
              />

              {/* Semi-Transparent Biometric Face Alignment Overlay */}
              {showGuides && !showOriginal ? (
                <svg
                  viewBox="0 0 100 120"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  {(() => {
                    const crown = preset.guides.crownY * 120;
                    const eye = preset.guides.eyeY * 120;
                    const chin = preset.guides.chinY * 120;
                    const ovalCy = (crown + chin) / 2;
                    const ovalRy = (chin - crown) / 2;
                    const ovalRx = (preset.guides.ovalWidthRatio * 100) / 2;

                    return (
                      <>
                        {/* Vertical center axis */}
                        <line
                          x1="50"
                          y1="0"
                          x2="50"
                          y2="120"
                          stroke="#0F766E"
                          strokeOpacity="0.35"
                          strokeWidth="0.45"
                          strokeDasharray="2 2"
                        />

                        {/* Subtle head oval */}
                        <ellipse
                          cx="50"
                          cy={ovalCy}
                          rx={ovalRx}
                          ry={ovalRy}
                          fill="none"
                          stroke="#0F766E"
                          strokeOpacity="0.58"
                          strokeWidth="0.6"
                          strokeDasharray="2.5 2"
                        />

                        {/* Crown line */}
                        <line
                          x1="0"
                          y1={crown}
                          x2="100"
                          y2={crown}
                          stroke="#0F766E"
                          strokeOpacity="0.82"
                          strokeWidth="0.55"
                          strokeDasharray="2.5 1.8"
                        />
                        <rect x="2" y={crown - 5.2} width="26" height="4.8" rx="1.2" fill="#0F766E" fillOpacity="0.86" />
                        <text x="15" y={crown - 1.7} textAnchor="middle" fill="#FFFFFF" fontSize="2.7" fontWeight="600">
                          KAFA TEPESİ
                        </text>

                        {/* Eye line */}
                        <line
                          x1="0"
                          y1={eye}
                          x2="100"
                          y2={eye}
                          stroke="#141413"
                          strokeOpacity="0.72"
                          strokeWidth="0.55"
                          strokeDasharray="2.5 1.8"
                        />
                        <rect x="2" y={eye - 5.2} width="23" height="4.8" rx="1.2" fill="#141413" fillOpacity="0.82" />
                        <text x="13.5" y={eye - 1.7} textAnchor="middle" fill="#FFFFFF" fontSize="2.7" fontWeight="600">
                          GÖZ HİZASI
                        </text>

                        {/* Chin line */}
                        <line
                          x1="0"
                          y1={chin}
                          x2="100"
                          y2={chin}
                          stroke="#0F766E"
                          strokeOpacity="0.82"
                          strokeWidth="0.55"
                          strokeDasharray="2.5 1.8"
                        />
                        <rect x="2" y={chin + 0.9} width="14" height="4.8" rx="1.2" fill="#0F766E" fillOpacity="0.86" />
                        <text x="9" y={chin + 4.3} textAnchor="middle" fill="#FFFFFF" fontSize="2.7" fontWeight="600">
                          ÇENE
                        </text>
                      </>
                    );
                  })()}
                </svg>
              ) : null}

              {/* Corner badge when viewing original */}
              {showOriginal ? (
                <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-[#141413]/85 px-2 py-0.5 text-[11px] font-semibold text-white">
                  Orijinal Fotoğraf
                </span>
              ) : null}
            </div>

            {/* Helper caption */}
            <div className="mt-3.5 flex items-center gap-2 text-[12px] text-[#575652]">
              <Move className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>
                {showOriginal
                  ? 'Düzenlemeye devam etmek için Biyometrik görünümüne dönün.'
                  : 'Sürükleyerek konumlandırın · Fare tekerleği ile yakınlaştırın'}
              </span>
            </div>
          </div>
        ) : (
          <div className="my-auto flex flex-col items-center">
            {/* 10x15 cm Print Sheet Live Preview */}
            <div
              style={{
                aspectRatio: sheetAspectRatio,
              }}
              className={`paper-shadow overflow-hidden rounded-[4px] bg-white ring-1 ring-[#141413]/12 ${
                sheetLayout.orientation === 'landscape'
                  ? 'w-[min(86vw,600px)] max-h-[calc(100dvh-220px)]'
                  : 'h-[min(calc(100dvh-235px),560px)] max-w-[84vw]'
              }`}
            >
              <canvas
                ref={sheetCanvasRef}
                className="block h-full w-full"
              />
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-center text-[12px] text-[#575652]">
              <span className="font-mono-tech font-medium text-[#141413]">
                10×15 cm · 300 DPI · {sheetLayout.slots.length} adet {preset.widthMm}×{preset.heightMm} mm
              </span>
              <span aria-hidden="true">·</span>
              <span>İnce kesim kılavuzlu · Filigransız</span>
            </div>
            {!supportedCounts.includes(6) ? (
              <p className="mt-1 text-[11px] text-[#787772]">
                {preset.widthMm}×{preset.heightMm} mm ölçüde resmi birebir ölçek korunarak 10×15 cm kağıda en fazla 4 adet yerleştirilir.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

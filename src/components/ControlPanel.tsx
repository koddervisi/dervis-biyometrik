import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  SunMedium,
  Wand2,
} from 'lucide-react';
import { BACKGROUND_OPTIONS, PHOTO_PRESETS } from '../data/presets';
import type {
  BackgroundId,
  BgRemovalState,
  ComplianceReport,
  LoadedPhoto,
  PresetId,
  ToneState,
  TransformState,
} from '../types/photo';

interface ControlPanelProps {
  photo: LoadedPhoto | null;
  presetId: PresetId;
  onPresetChange: (id: PresetId) => void;
  bgId: BackgroundId;
  onBgChange: (id: BackgroundId) => void;
  transform: TransformState;
  onTransformChange: (next: TransformState) => void;
  tone: ToneState;
  onToneChange: (next: ToneState) => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  showOriginal: boolean;
  onToggleOriginal: (val: boolean) => void;
  bgRemoval: BgRemovalState;
  onRunBgRemoval: () => void;
  onAutoCenter: () => void;
  onResetAdjustments: () => void;
  onUploadFile: (file: File) => void;
  compliance: ComplianceReport | null;
}

export function ControlPanel({
  photo,
  presetId,
  onPresetChange,
  bgId,
  onBgChange,
  transform,
  onTransformChange,
  tone,
  onToneChange,
  showGuides,
  onToggleGuides,
  showOriginal,
  onToggleOriginal,
  bgRemoval,
  onRunBgRemoval,
  onAutoCenter,
  onResetAdjustments,
  onUploadFile,
  compliance,
}: ControlPanelProps) {
  const dropInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const isRemoving = bgRemoval.status === 'running';
  const hasCutout = Boolean(photo?.cutoutImage);

  return (
    <aside className="flex h-full flex-col overflow-y-auto border-r border-[#E4E2DA] bg-[#F6F5F1]">
      <div className="space-y-5 p-4 lg:p-5">
        {/* 1. Photo Upload / Dropzone */}
        <section aria-label="Fotoğraf yükleme">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#575652]">
              1. Fotoğraf
            </h2>
            {photo ? (
              <span className="font-mono-tech text-[11px] text-[#787772]">
                {photo.width}×{photo.height} px
              </span>
            ) : null}
          </div>

          <input
            ref={dropInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleInputChange}
            className="hidden"
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => dropInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                dropInputRef.current?.click();
              }
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`group cursor-pointer rounded-lg border border-dashed transition-[border-color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              isDragging
                ? 'border-[#0F766E] bg-[#0F766E]/8'
                : photo
                  ? 'border-[#D3D0C5] bg-white hover:border-[#0F766E]/60'
                  : 'border-[#CFCBC0] bg-[#FAF9F6] hover:border-[#0F766E] hover:bg-white'
            }`}
          >
            {photo ? (
              <div className="flex items-center gap-3 p-2.5">
                <img
                  src={photo.originalUrl}
                  alt="Yüklenen fotoğraf"
                  className="h-12 w-12 shrink-0 rounded-md border border-[#E4E2DA] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[#141413]">
                    {photo.fileName}
                  </p>
                  <p className="text-[11.5px] text-[#6B6A65]">
                    Değiştirmek için tıklayın veya yeni fotoğraf sürükleyin
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center px-4 py-6 text-center">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E2DA] bg-white text-[#0F766E] shadow-2xs transition-transform duration-150 group-hover:scale-105">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <p className="text-[13px] font-semibold text-[#141413]">
                  Fotoğrafı buraya sürükleyin veya seçin
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#6B6A65]">
                  JPG, PNG veya WebP · Tamamen tarayıcınızda işlenir
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 2. Official Size Presets */}
        <section aria-label="Resmi ölçü seçimi">
          <h2 className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#575652]">
            2. Resmi Ölçü (300 DPI)
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
            {PHOTO_PRESETS.map((preset) => {
              const active = preset.id === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onPresetChange(preset.id)}
                  aria-pressed={active}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-[border-color,background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                    active
                      ? 'border-[#0F766E] bg-white shadow-[0_0_0_1px_rgba(15,118,110,0.2)]'
                      : 'border-[#E4E2DA] bg-[#FAF9F6] hover:border-[#D3D0C5] hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#141413]">
                        {preset.name}
                      </span>
                      {active ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" />
                      ) : null}
                    </div>
                    <p className="text-[11.5px] text-[#6B6A65]">{preset.usage}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono-tech text-[12px] font-semibold text-[#141413]">
                      {preset.widthMm}×{preset.heightMm} mm
                    </div>
                    <div className="font-mono-tech text-[10.5px] text-[#787772]">
                      {preset.widthPx}×{preset.heightPx} px
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. 100% Local AI Background Removal */}
        <section
          aria-label="Yapay zeka arka plan temizleme"
          className="rounded-lg border border-[#E4E2DA] bg-white p-3.5"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#0F766E]" />
              <h2 className="text-[12.5px] font-semibold text-[#141413]">
                Yapay Zeka Arka Plan Silme
              </h2>
            </div>
            <span className="rounded bg-[#0F766E]/10 px-1.5 py-0.5 font-mono-tech text-[10px] font-medium text-[#0F766E]">
              %100 Cihaz İçi
            </span>
          </div>

          <motion.button
            type="button"
            disabled={!photo || isRemoving}
            whileTap={!photo || isRemoving ? undefined : { scale: 0.98 }}
            onClick={onRunBgRemoval}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#141413] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#F6F5F1] transition-[background-color,opacity] duration-150 hover:bg-[#2A2A28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isRemoving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#5EEAD4]" />
                <span>İşleniyor… %{bgRemoval.percent}</span>
              </>
            ) : hasCutout ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-[#5EEAD4]" />
                <span>Arka Plan Temizlendi (Yeniden Çalıştır)</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4 text-[#5EEAD4]" />
                <span>Arka Planı Sil ve Beyaza Çevir</span>
              </>
            )}
          </motion.button>

          {/* Progress Bar */}
          {isRemoving ? (
            <div className="mt-3 space-y-1.5" role="progressbar" aria-valuenow={bgRemoval.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="flex items-center justify-between text-[11px] text-[#575652]">
                <span className="truncate">{bgRemoval.stage}</span>
                <span className="font-mono-tech font-semibold text-[#0F766E]">
                  %{bgRemoval.percent}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECEAE2]">
                <div
                  className="h-full rounded-full bg-[#0F766E] transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.max(4, bgRemoval.percent)}%` }}
                />
              </div>
              <p className="text-[10.5px] text-[#787772]">
                İlk çalışmada yapay zeka modeli tarayıcı önbelleğine alınır; sonraki fotoğraflar çok daha hızlı işlenir.
              </p>
            </div>
          ) : null}

          {bgRemoval.status === 'error' && bgRemoval.error ? (
            <div
              role="alert"
              className="mt-2.5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50/80 px-2.5 py-2 text-[11.5px] text-red-800"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{bgRemoval.error}</span>
            </div>
          ) : null}

          {/* Background Color Swatches */}
          <div className="mt-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-[#575652]">Arka Plan Rengi</span>
              {!hasCutout && photo ? (
                <span className="text-[10.5px] text-[#787772]">Arka plan silinince uygulanır</span>
              ) : null}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BACKGROUND_OPTIONS.map((opt) => {
                const active = opt.id === bgId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onBgChange(opt.id)}
                    aria-pressed={active}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium transition-[border-color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E] ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E]/6 text-[#141413]'
                        : 'border-[#E4E2DA] bg-[#FAF9F6] text-[#575652] hover:border-[#D3D0C5]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#141413]/20"
                      style={{ backgroundColor: opt.hex }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Original / Biometric Compare Switch */}
          {photo ? (
            <div className="mt-3 flex items-center justify-between border-t border-[#ECEAE2] pt-3">
              <span className="text-[11.5px] font-medium text-[#575652]">Görünüm Karşılaştır</span>
              <div
                role="group"
                aria-label="Orijinal ve Biyometrik karşılaştırma"
                className="flex rounded-md border border-[#E4E2DA] bg-[#ECEAE2]/75 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onToggleOriginal(false)}
                  aria-pressed={!showOriginal}
                  className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-semibold transition-[background-color,color] duration-150 ${
                    !showOriginal
                      ? 'bg-white text-[#141413] shadow-2xs'
                      : 'text-[#6B6A65] hover:text-[#141413]'
                  }`}
                >
                  Biyometrik
                </button>
                <button
                  type="button"
                  onClick={() => onToggleOriginal(true)}
                  aria-pressed={showOriginal}
                  className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-semibold transition-[background-color,color] duration-150 ${
                    showOriginal
                      ? 'bg-white text-[#141413] shadow-2xs'
                      : 'text-[#6B6A65] hover:text-[#141413]'
                  }`}
                >
                  Orijinal
                </button>
              </div>
            </div>
          ) : null}
        </section>

        {/* 4. Alignment & Tone Sliders */}
        <section
          aria-label="Hizalama ve ışık ayarları"
          className="rounded-lg border border-[#E4E2DA] bg-white p-3.5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[12.5px] font-semibold text-[#141413]">
              Hizalama & Ton Ayarı
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!photo}
                onClick={onAutoCenter}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#0F766E]/30 bg-[#0F766E]/8 px-2 py-1 text-[11px] font-semibold text-[#0F766E] transition-colors hover:bg-[#0F766E]/15 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Crosshair className="h-3 w-3" />
                <span>Otomatik Ortala</span>
              </button>
              <button
                type="button"
                onClick={onToggleGuides}
                aria-pressed={showGuides}
                title="Yüz hizalama kılavuz çizgilerini aç/kapat"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                  showGuides
                    ? 'border-[#141413]/20 bg-[#141413] text-[#F6F5F1]'
                    : 'border-[#E4E2DA] bg-[#FAF9F6] text-[#575652] hover:text-[#141413]'
                }`}
              >
                {showGuides ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                <span>Kılavuz</span>
              </button>
            </div>
          </div>

          <div className={`space-y-3 ${!photo ? 'pointer-events-none opacity-45' : ''}`}>
            {/* Zoom */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11.5px]">
                <label htmlFor="slider-zoom" className="font-medium text-[#575652]">
                  Yakınlaştırma (Zoom)
                </label>
                <span className="font-mono-tech text-[11px] font-medium text-[#141413]">
                  {Math.round(transform.zoom * 100)}%
                </span>
              </div>
              <input
                id="slider-zoom"
                type="range"
                min={0.6}
                max={2.6}
                step={0.01}
                value={transform.zoom}
                onChange={(e) =>
                  onTransformChange({ ...transform, zoom: Number(e.target.value) })
                }
                className="studio-range"
              />
            </div>

            {/* Rotation */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11.5px]">
                <label htmlFor="slider-rotation" className="font-medium text-[#575652]">
                  İnce Döndürme
                </label>
                <span className="font-mono-tech text-[11px] font-medium text-[#141413]">
                  {transform.rotation > 0 ? `+${transform.rotation.toFixed(1)}°` : `${transform.rotation.toFixed(1)}°`}
                </span>
              </div>
              <input
                id="slider-rotation"
                type="range"
                min={-10}
                max={10}
                step={0.2}
                value={transform.rotation}
                onChange={(e) =>
                  onTransformChange({ ...transform, rotation: Number(e.target.value) })
                }
                className="studio-range"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-[#ECEAE2] pt-3">
              {/* Brightness */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11.5px]">
                  <label htmlFor="slider-brightness" className="flex items-center gap-1 font-medium text-[#575652]">
                    <SunMedium className="h-3 w-3 text-[#787772]" />
                    Parlaklık
                  </label>
                  <span className="font-mono-tech text-[11px] text-[#141413]">
                    {tone.brightness > 0 ? `+${tone.brightness}` : tone.brightness}
                  </span>
                </div>
                <input
                  id="slider-brightness"
                  type="range"
                  min={-25}
                  max={25}
                  step={1}
                  value={tone.brightness}
                  onChange={(e) =>
                    onToneChange({ ...tone, brightness: Number(e.target.value) })
                  }
                  className="studio-range"
                />
              </div>

              {/* Contrast */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11.5px]">
                  <label htmlFor="slider-contrast" className="font-medium text-[#575652]">
                    Kontrast
                  </label>
                  <span className="font-mono-tech text-[11px] text-[#141413]">
                    {tone.contrast > 0 ? `+${tone.contrast}` : tone.contrast}
                  </span>
                </div>
                <input
                  id="slider-contrast"
                  type="range"
                  min={-25}
                  max={25}
                  step={1}
                  value={tone.contrast}
                  onChange={(e) =>
                    onToneChange({ ...tone, contrast: Number(e.target.value) })
                  }
                  className="studio-range"
                />
              </div>
            </div>

            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={onResetAdjustments}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#6B6A65] transition-colors hover:text-[#141413]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Tüm ayarları sıfırla</span>
              </button>
            </div>
          </div>
        </section>

        {/* 5. Live Biometric Compliance Card */}
        <section
          aria-label="Anlık uyumluluk kontrolü"
          className="rounded-lg border border-[#E4E2DA] bg-white p-3.5"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
              <h2 className="text-[12.5px] font-semibold text-[#141413]">
                Anlık Uyumluluk Kontrolü
              </h2>
            </div>
            {compliance ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                  compliance.overall === 'pass'
                    ? 'bg-[#0F766E]/12 text-[#0F766E]'
                    : compliance.overall === 'warn'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-red-100 text-red-700'
                }`}
              >
                {compliance.overall === 'pass'
                  ? 'Standarta Uygun'
                  : compliance.overall === 'warn'
                    ? 'İyileştirilebilir'
                    : 'Düzeltme Gerekli'}
              </span>
            ) : null}
          </div>

          {compliance ? (
            <ul className="space-y-2">
              {compliance.checks.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 rounded-md bg-[#FAF9F6] px-2.5 py-2"
                >
                  {item.status === 'pass' ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                  ) : item.status === 'warn' ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[#141413]">{item.label}</div>
                    <p className="text-[11px] leading-snug text-[#575652]">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-md bg-[#FAF9F6] px-3 py-2.5 text-[11.5px] text-[#6B6A65]">
              Fotoğraf yüklediğinizde arka plan beyazlığı, 300 DPI çözünürlük yeterliliği ve oran uyumu anlık denetlenir.
            </p>
          )}
        </section>
      </div>
    </aside>
  );
}

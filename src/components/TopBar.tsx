import { useRef, type ChangeEvent } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Download,
  Grid2x2,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SheetFormat } from '../types/photo';

interface TopBarProps {
  hasPhoto: boolean;
  onUploadFile: (file: File) => void;
  onClearPhoto: () => void;
  onDownloadSingle: () => void;
  onDownloadSheet: () => void;
  exportState: 'idle' | 'single' | 'sheet' | 'done';
  sheetFormat: SheetFormat;
  statusMessage: string | null;
}

export function TopBar({
  hasPhoto,
  onUploadFile,
  onClearPhoto,
  onDownloadSingle,
  onDownloadSheet,
  exportState,
  sheetFormat,
  statusMessage,
}: TopBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  const isBusy = exportState === 'single' || exportState === 'sheet';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E2DA] bg-[#F6F5F1]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-3 px-4 lg:px-6">
        {/* Left: Editorial Mark + Trust Line */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-[#141413] bg-[#141413] text-[12px] font-semibold tracking-tight text-[#F6F5F1]"
              aria-hidden="true"
            >
              D
            </div>
            <div className="flex items-baseline gap-2.5 truncate">
              <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-[#141413]">
                Derviş Biyometrik
              </h1>
              <span className="hidden text-[12px] text-[#6B6A65] lg:inline">
                Sunucu yok · Fotoğrafınız cihazdan çıkmaz · 0 TL
              </span>
            </div>
          </div>

          {statusMessage ? (
            <span
              role="status"
              className="hidden truncate rounded border border-[#0F766E]/25 bg-[#0F766E]/8 px-2 py-0.5 text-[11.5px] font-medium text-[#0F766E] md:inline-block"
            >
              {statusMessage}
            </span>
          ) : null}
        </div>

        {/* Right: Upload, Clear, Export Buttons */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            onClick={() => inputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E4E2DA] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#141413] transition-[background-color,border-color] duration-150 hover:border-[#D3D0C5] hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            <Upload className="h-3.5 w-3.5 text-[#0F766E]" />
            <span className="hidden sm:inline">{hasPhoto ? 'Fotoğraf Değiştir' : 'Fotoğraf Yükle'}</span>
            <span className="sm:hidden">Yükle</span>
          </motion.button>

          {hasPhoto ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              onClick={onClearPhoto}
              title="Fotoğrafı temizle"
              aria-label="Fotoğrafı temizle"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E4E2DA] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#575652] transition-[background-color,border-color,color] duration-150 hover:border-[#D3D0C5] hover:bg-[#FAF9F6] hover:text-[#141413] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Temizle</span>
            </motion.button>
          ) : null}

          <div className="hidden h-5 w-px bg-[#E4E2DA] sm:block" aria-hidden="true" />

          <motion.button
            type="button"
            disabled={!hasPhoto || isBusy}
            whileTap={!hasPhoto || isBusy ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            onClick={onDownloadSingle}
            title="Tekil 300 DPI dijital PNG indir"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#141413]/15 bg-white px-3 py-1.5 text-[12px] font-semibold text-[#141413] transition-[background-color,border-color,opacity] duration-150 hover:border-[#141413]/35 hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {exportState === 'single' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
            ) : (
              <Download className="h-3.5 w-3.5 text-[#0F766E]" />
            )}
            <span>PNG İndir</span>
          </motion.button>

          <motion.button
            type="button"
            disabled={!hasPhoto || isBusy}
            whileTap={!hasPhoto || isBusy ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            onClick={onDownloadSheet}
            title={`10×15 cm 300 DPI ${sheetFormat.toUpperCase()} baskı şablonu indir`}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0F766E] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-[background-color,opacity] duration-150 hover:bg-[#115E59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {exportState === 'sheet' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : exportState === 'done' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Grid2x2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">10×15 Baskı İndir</span>
            <span className="sm:hidden">10×15</span>
          </motion.button>
        </div>
      </div>

      {/* Compact Trust Strip on smaller screens */}
      <div className="flex items-center justify-between border-t border-[#E4E2DA]/80 bg-[#FAF9F6] px-4 py-1 text-[11px] text-[#6B6A65] lg:hidden">
        <span>Derviş Biyometrik · Sunucu yok · Fotoğrafınız cihazdan çıkmaz · 0 TL</span>
        {statusMessage ? (
          <span className="font-medium text-[#0F766E] md:hidden">{statusMessage}</span>
        ) : null}
      </div>
    </header>
  );
}

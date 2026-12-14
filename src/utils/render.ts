import { DEFAULT_TRANSFORM, TARGET_DPI } from '../data/presets';
import type { PhotoPreset, SheetCount, SheetFormat, ToneState, TransformState } from '../types/photo';
import {
  computeCoverScale,
  computeSheetLayout,
  injectPngDpi,
  patchJpegDpi,
} from './biometric';

export function buildFilterString(tone: ToneState): string {
  const b = 100 + tone.brightness;
  const c = 100 + tone.contrast;
  if (b === 100 && c === 100) return 'none';
  return `brightness(${b}%) contrast(${c}%)`;
}

export function renderBiometricCanvas(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  targetW: number,
  targetH: number,
  transform: TransformState,
  tone: ToneState,
  backgroundHex: string,
): void {
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = backgroundHex;
  ctx.fillRect(0, 0, targetW, targetH);

  const scale = computeCoverScale(image.naturalWidth, image.naturalHeight, targetW, targetH) * transform.zoom;
  const cx = targetW / 2 + transform.offsetX * targetW;
  const cy = targetH / 2 + transform.offsetY * targetH;

  ctx.translate(cx, cy);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.filter = buildFilterString(tone);

  const drawW = image.naturalWidth * scale;
  const drawH = image.naturalHeight * scale;
  ctx.drawImage(image, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

/**
 * Samples top, upper-left, and upper-right border pixels on the rendered biometric frame
 * to estimate background whiteness (0..100%).
 */
export function measureBorderWhiteness(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width < 16 || canvas.height < 16) return 0;

  const w = canvas.width;
  const h = canvas.height;
  const { data } = ctx.getImageData(0, 0, w, h);

  let whiteLike = 0;
  let total = 0;

  const samplePixel = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    // High luminance + low color cast indicates clean white studio backdrop
    if (luminance >= 235 && chroma <= 18) {
      whiteLike++;
    }
    total++;
  };

  const stepX = Math.max(2, Math.floor(w / 24));
  const stepY = Math.max(2, Math.floor(h / 24));
  const topBand = Math.max(4, Math.floor(h * 0.08));
  const sideBand = Math.max(4, Math.floor(w * 0.08));

  for (let x = 2; x < w - 2; x += stepX) {
    samplePixel(x, Math.floor(topBand * 0.5));
  }
  for (let y = topBand; y < Math.floor(h * 0.55); y += stepY) {
    samplePixel(Math.floor(sideBand * 0.5), y);
    samplePixel(w - 1 - Math.floor(sideBand * 0.5), y);
  }

  return total > 0 ? Math.round((whiteLike / total) * 100) : 0;
}

/**
 * Inspects alpha bounds when AI cutout is available to center the head horizontally
 * and align the top of the head near the preset's crown guide line.
 */
export function computeSmartAutoCenter(
  image: HTMLImageElement,
  preset: PhotoPreset,
  hasCutout: boolean,
): TransformState {
  if (!hasCutout) {
    return { ...DEFAULT_TRANSFORM };
  }

  const probeW = 160;
  const probeH = Math.max(1, Math.round((image.naturalHeight / image.naturalWidth) * probeW));
  const off = document.createElement('canvas');
  off.width = probeW;
  off.height = probeH;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { ...DEFAULT_TRANSFORM };

  ctx.drawImage(image, 0, 0, probeW, probeH);
  const { data } = ctx.getImageData(0, 0, probeW, probeH);

  let minY = probeH;
  let maxY = 0;
  let found = false;

  // Find vertical subject extent first
  for (let y = 0; y < probeH; y++) {
    for (let x = 0; x < probeW; x++) {
      if (data[(y * probeW + x) * 4 + 3] > 40) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }
  if (!found || maxY <= minY) return { ...DEFAULT_TRANSFORM };

  // Compute horizontal center of the upper 45% of the subject (head region)
  const headEndY = Math.min(probeH - 1, Math.round(minY + (maxY - minY) * 0.45));
  let sumX = 0;
  let countX = 0;
  for (let y = minY; y <= headEndY; y++) {
    for (let x = 0; x < probeW; x++) {
      if (data[(y * probeW + x) * 4 + 3] > 60) {
        sumX += x;
        countX++;
      }
    }
  }

  const headCenterXNorm = countX > 0 ? sumX / countX / probeW : 0.5;
  const topYNorm = minY / probeH;
  const subjectHeightNorm = (maxY - minY) / probeH;

  const baseScale = computeCoverScale(
    image.naturalWidth,
    image.naturalHeight,
    preset.widthPx,
    preset.heightPx,
  );

  // Target subject span from crownY down to bottom edge so shoulders stay grounded
  const desiredSpanRatio = 1 - preset.guides.crownY + 0.03;
  const currentSpanRatio = (subjectHeightNorm * image.naturalHeight * baseScale) / preset.heightPx;
  const rawZoom = currentSpanRatio > 0.15 ? desiredSpanRatio / currentSpanRatio : 1;
  const zoom = Math.min(2.2, Math.max(0.85, Number(rawZoom.toFixed(2))));

  const scale = baseScale * zoom;
  const drawW = image.naturalWidth * scale;
  const drawH = image.naturalHeight * scale;

  const offsetX = ((0.5 - headCenterXNorm) * drawW) / preset.widthPx;
  // Place topYNorm at preset.guides.crownY
  const targetTopPx = preset.guides.crownY * preset.heightPx;
  const currentTopOffset = (topYNorm - 0.5) * drawH;
  const centerY = targetTopPx - currentTopOffset;
  const offsetY = (centerY - preset.heightPx / 2) / preset.heightPx;

  return {
    offsetX: Number(Math.max(-0.4, Math.min(0.4, offsetX)).toFixed(3)),
    offsetY: Number(Math.max(-0.4, Math.min(0.4, offsetY)).toFixed(3)),
    zoom,
    rotation: 0,
  };
}

/**
 * Renders a 10x15 cm 300 DPI print sheet with thin, clean corner & edge cut marks (zero watermark).
 */
export function renderPrintSheetCanvas(
  canvas: HTMLCanvasElement,
  singleCanvas: HTMLCanvasElement,
  preset: PhotoPreset,
  count: SheetCount,
  previewScale: number = 1,
): void {
  const layout = computeSheetLayout(preset, count);
  const w = Math.round(layout.sheetW * previewScale);
  const h = Math.round(layout.sheetH * previewScale);

  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Draw photos
  for (const slot of layout.slots) {
    const sx = slot.x * previewScale;
    const sy = slot.y * previewScale;
    const sw = slot.w * previewScale;
    const sh = slot.h * previewScale;
    ctx.drawImage(singleCanvas, sx, sy, sw, sh);

    // Subtle hairline border around each photo for clean cutting
    ctx.strokeStyle = 'rgba(20, 20, 19, 0.22)';
    ctx.lineWidth = Math.max(1, 1.2 * previewScale);
    ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1);
  }

  // Thin outer crop tick marks aligned with slot edges
  const tickLen = Math.max(8, 22 * previewScale);
  ctx.strokeStyle = 'rgba(20, 20, 19, 0.45)';
  ctx.lineWidth = Math.max(1, 1.5 * previewScale);
  ctx.beginPath();

  const xLines = new Set<number>();
  const yLines = new Set<number>();
  for (const slot of layout.slots) {
    xLines.add(Math.round(slot.x * previewScale));
    xLines.add(Math.round((slot.x + slot.w) * previewScale));
    yLines.add(Math.round(slot.y * previewScale));
    yLines.add(Math.round((slot.y + slot.h) * previewScale));
  }

  const minY = Math.min(...yLines);
  const maxY = Math.max(...yLines);
  const minX = Math.min(...xLines);
  const maxX = Math.max(...xLines);

  for (const x of xLines) {
    ctx.moveTo(x + 0.5, Math.max(2, minY - tickLen));
    ctx.lineTo(x + 0.5, Math.max(2, minY - 3));
    ctx.moveTo(x + 0.5, Math.min(h - 2, maxY + 3));
    ctx.lineTo(x + 0.5, Math.min(h - 2, maxY + tickLen));
  }
  for (const y of yLines) {
    ctx.moveTo(Math.max(2, minX - tickLen), y + 0.5);
    ctx.lineTo(Math.max(2, minX - 3), y + 0.5);
    ctx.moveTo(Math.min(w - 2, maxX + 3), y + 0.5);
    ctx.lineTo(Math.min(w - 2, maxX + tickLen), y + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

async function canvasToDpiBlob(
  canvas: HTMLCanvasElement,
  format: SheetFormat,
): Promise<Blob> {
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpg' ? 0.96 : undefined;
  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Tuval dışa aktarılamadı'))),
      mime,
      quality,
    );
  });

  const buffer = new Uint8Array(await rawBlob.arrayBuffer());
  const patched =
    format === 'png'
      ? injectPngDpi(buffer, TARGET_DPI)
      : patchJpegDpi(buffer, TARGET_DPI);

  return new Blob([patched.buffer as ArrayBuffer], { type: mime });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugBaseName(fileName: string): string {
  const clean = fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '');
  return clean ? clean.slice(0, 32).toLowerCase() : 'biyometrik';
}

export async function downloadSingleBiometricPng(params: {
  image: HTMLImageElement;
  preset: PhotoPreset;
  transform: TransformState;
  tone: ToneState;
  backgroundHex: string;
  fileName: string;
}): Promise<void> {
  const { image, preset, transform, tone, backgroundHex, fileName } = params;
  const canvas = document.createElement('canvas');
  renderBiometricCanvas(canvas, image, preset.widthPx, preset.heightPx, transform, tone, backgroundHex);
  const blob = await canvasToDpiBlob(canvas, 'png');
  const outName = `dervis-${slugBaseName(fileName)}-${preset.widthMm}x${preset.heightMm}mm-300dpi.png`;
  triggerDownload(blob, outName);
}

export async function downloadPrintSheetFile(params: {
  image: HTMLImageElement;
  preset: PhotoPreset;
  transform: TransformState;
  tone: ToneState;
  backgroundHex: string;
  count: SheetCount;
  format: SheetFormat;
  fileName: string;
}): Promise<void> {
  const { image, preset, transform, tone, backgroundHex, count, format, fileName } = params;
  const singleCanvas = document.createElement('canvas');
  renderBiometricCanvas(
    singleCanvas,
    image,
    preset.widthPx,
    preset.heightPx,
    transform,
    tone,
    backgroundHex,
  );

  const sheetCanvas = document.createElement('canvas');
  renderPrintSheetCanvas(sheetCanvas, singleCanvas, preset, count, 1);

  const blob = await canvasToDpiBlob(sheetCanvas, format);
  const layout = computeSheetLayout(preset, count);
  const outName = `dervis-${slugBaseName(fileName)}-10x15cm-${layout.slots.length}li-${preset.widthMm}x${preset.heightMm}mm-300dpi.${format}`;
  triggerDownload(blob, outName);
}

import { TARGET_DPI } from '../data/presets.ts';
import type {
  BackgroundOption,
  ComplianceCheck,
  ComplianceReport,
  ComplianceSeverity,
  PhotoPreset,
  SheetCount,
  TransformState,
} from '../types/photo';

// Standard 10x15 cm (4x6 in) photo lab paper at 300 DPI
export const SHEET_SHORT_PX = 1200; // 101.6 mm
export const SHEET_LONG_PX = 1800; // 152.4 mm

export interface SheetSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SheetLayout {
  sheetW: number;
  sheetH: number;
  cols: number;
  rows: number;
  gapX: number;
  gapY: number;
  orientation: 'portrait' | 'landscape';
  slots: SheetSlot[];
}

export function computeCoverScale(
  imgW: number,
  imgH: number,
  frameW: number,
  frameH: number,
): number {
  if (imgW <= 0 || imgH <= 0 || frameW <= 0 || frameH <= 0) return 1;
  return Math.max(frameW / imgW, frameH / imgH);
}

export function computeEffectiveDpi(
  imgW: number,
  imgH: number,
  preset: PhotoPreset,
  zoom: number,
): number {
  if (imgW <= 0 || imgH <= 0 || zoom <= 0) return 0;
  const baseScale = computeCoverScale(imgW, imgH, preset.widthPx, preset.heightPx);
  return Math.round(TARGET_DPI / (baseScale * zoom));
}

/**
 * Checks whether the transformed source image covers the target frame without leaving raw edge gaps.
 * When AI cutout is active, top/side empty space is seamlessly filled by the chosen background color,
 * so only bottom-center coverage (avoiding a floating cut-off torso) and horizontal overlap are checked.
 */
export function checkFrameCoverage(
  imgW: number,
  imgH: number,
  preset: PhotoPreset,
  transform: TransformState,
  hasCutout: boolean,
): { fullyCovered: boolean; bottomCovered: boolean } {
  const frameW = preset.widthPx;
  const frameH = preset.heightPx;
  const scale = computeCoverScale(imgW, imgH, frameW, frameH) * transform.zoom;
  if (scale <= 0) return { fullyCovered: false, bottomCovered: false };

  const rad = (-transform.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const tx = transform.offsetX * frameW;
  const ty = transform.offsetY * frameH;
  const halfW = imgW / 2 + 0.75;
  const halfH = imgH / 2 + 0.75;

  const isInside = (fx: number, fy: number) => {
    const dx = fx - tx;
    const dy = fy - ty;
    const sx = (dx * cos - dy * sin) / scale;
    const sy = (dx * sin + dy * cos) / scale;
    return Math.abs(sx) <= halfW && Math.abs(sy) <= halfH;
  };

  const corners: [number, number][] = [
    [-frameW / 2, -frameH / 2],
    [frameW / 2, -frameH / 2],
    [-frameW / 2, frameH / 2],
    [frameW / 2, frameH / 2],
  ];

  const allCorners = corners.every(([x, y]) => isInside(x, y));
  const bottomCovered = isInside(0, frameH / 2 - 2);
  const centerCovered = isInside(0, 0);

  return {
    fullyCovered: hasCutout ? bottomCovered && centerCovered : allCorners,
    bottomCovered,
  };
}

export function getSupportedSheetCounts(preset: PhotoPreset): SheetCount[] {
  // Exact 1:1 physical fit on 10x15 cm (1200x1800 px @ 300 DPI) without shrinking official mm size
  const fits6Landscape =
    preset.widthPx * 3 + 24 * 2 <= SHEET_LONG_PX && preset.heightPx * 2 + 24 <= SHEET_SHORT_PX;
  const fits6Portrait =
    preset.widthPx * 2 + 24 <= SHEET_SHORT_PX && preset.heightPx * 3 + 24 * 2 <= SHEET_LONG_PX;
  return fits6Landscape || fits6Portrait ? [4, 6] : [4];
}

export function computeSheetLayout(preset: PhotoPreset, requestedCount: SheetCount): SheetLayout {
  const supported = getSupportedSheetCounts(preset);
  const count: SheetCount = supported.includes(requestedCount) ? requestedCount : supported[0];

  const isLandscape = preset.id === 'schengen';
  const sheetW = isLandscape ? SHEET_LONG_PX : SHEET_SHORT_PX;
  const sheetH = isLandscape ? SHEET_SHORT_PX : SHEET_LONG_PX;
  const cols = count === 6 ? (isLandscape ? 3 : 2) : 2;
  const rows = count === 6 ? (isLandscape ? 2 : 3) : 2;

  const slackX = sheetW - cols * preset.widthPx;
  const slackY = sheetH - rows * preset.heightPx;

  const gapX = Math.max(4, Math.min(28, Math.floor(slackX / (cols + 1))));
  const gapY = Math.max(4, Math.min(28, Math.floor(slackY / (rows + 1))));

  const gridW = cols * preset.widthPx + (cols - 1) * gapX;
  const gridH = rows * preset.heightPx + (rows - 1) * gapY;
  const startX = Math.floor((sheetW - gridW) / 2);
  const startY = Math.floor((sheetH - gridH) / 2);

  const slots: SheetSlot[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: startX + c * (preset.widthPx + gapX),
        y: startY + r * (preset.heightPx + gapY),
        w: preset.widthPx,
        h: preset.heightPx,
      });
    }
  }

  return {
    sheetW,
    sheetH,
    cols,
    rows,
    gapX,
    gapY,
    orientation: isLandscape ? 'landscape' : 'portrait',
    slots,
  };
}

export function evaluateCompliance(params: {
  imgW: number;
  imgH: number;
  preset: PhotoPreset;
  transform: TransformState;
  hasCutout: boolean;
  bgOption: BackgroundOption;
  bgWhiteness: number;
}): ComplianceReport {
  const { imgW, imgH, preset, transform, hasCutout, bgOption, bgWhiteness } = params;
  const effectiveDpi = computeEffectiveDpi(imgW, imgH, preset, transform.zoom);
  const coverage = checkFrameCoverage(imgW, imgH, preset, transform, hasCutout);

  // 1. Background whiteness check
  let bgCheck: ComplianceCheck;
  if (hasCutout && bgOption.officialWhite) {
    bgCheck = {
      id: 'background',
      label: 'Arka Plan Beyazlığı',
      status: 'pass',
      detail: 'Saf beyaz (#FFFFFF) arka plan resmi standartlara uygun.',
    };
  } else if (hasCutout && !bgOption.officialWhite) {
    bgCheck = {
      id: 'background',
      label: 'Arka Plan Beyazlığı',
      status: 'warn',
      detail: `${bgOption.label} seçili. Resmi pasaport/kimlik için Saf Beyaz önerilir.`,
    };
  } else if (bgWhiteness >= 92) {
    bgCheck = {
      id: 'background',
      label: 'Arka Plan Beyazlığı',
      status: 'pass',
      detail: `Kenar beyazlığı %${bgWhiteness} — temiz açık fon tespit edildi.`,
    };
  } else if (bgWhiteness >= 75) {
    bgCheck = {
      id: 'background',
      label: 'Arka Plan Beyazlığı',
      status: 'warn',
      detail: `Kenar beyazlığı %${bgWhiteness}. Tek tıkla yapay zeka temizleme önerilir.`,
    };
  } else {
    bgCheck = {
      id: 'background',
      label: 'Arka Plan Beyazlığı',
      status: 'fail',
      detail: `Arka plan beyaz değil (%${bgWhiteness}). Yapay zeka ile saf beyaza çevirin.`,
    };
  }

  // 2. Resolution / 300 DPI check
  let resCheck: ComplianceCheck;
  if (effectiveDpi >= 300) {
    resCheck = {
      id: 'resolution',
      label: 'Çözünürlük (300 DPI)',
      status: 'pass',
      detail: `${effectiveDpi} DPI etkin çözünürlük (${preset.widthPx}×${preset.heightPx} px tam karşılanıyor).`,
    };
  } else if (effectiveDpi >= 200) {
    resCheck = {
      id: 'resolution',
      label: 'Çözünürlük (300 DPI)',
      status: 'warn',
      detail: `${effectiveDpi} DPI etkin çözünürlük. Yakınlaştırmayı azaltın veya daha yüksek çözünürlüklü fotoğraf kullanın.`,
    };
  } else {
    resCheck = {
      id: 'resolution',
      label: 'Çözünürlük (300 DPI)',
      status: 'fail',
      detail: `${effectiveDpi} DPI baskı için düşük (hedef ≥300 DPI). Daha net bir kaynak fotoğraf yükleyin.`,
    };
  }

  // 3. Aspect & framing check
  let aspectCheck: ComplianceCheck;
  if (coverage.fullyCovered) {
    aspectCheck = {
      id: 'aspect',
      label: 'Oran & Kadraj Uyumu',
      status: 'pass',
      detail: `${preset.widthMm}×${preset.heightMm} mm resmi oran boşluksuz doluyor.`,
    };
  } else if (hasCutout && !coverage.bottomCovered) {
    aspectCheck = {
      id: 'aspect',
      label: 'Oran & Kadraj Uyumu',
      status: 'warn',
      detail: 'Alt kenarda omuz boşluğu görünüyor. Fotoğrafı hafifçe aşağı alın veya yakınlaştırın.',
    };
  } else {
    aspectCheck = {
      id: 'aspect',
      label: 'Oran & Kadraj Uyumu',
      status: 'fail',
      detail: 'Fotoğraf çerçeveyi tam kaplamıyor. Yakınlaştırın veya "Otomatik Ortala" kullanın.',
    };
  }

  const checks = [bgCheck, resCheck, aspectCheck];
  const overall: ComplianceSeverity = checks.some((c) => c.status === 'fail')
    ? 'fail'
    : checks.some((c) => c.status === 'warn')
      ? 'warn'
      : 'pass';

  return { overall, effectiveDpi, bgWhiteness, checks };
}

// --- 300 DPI Metadata Injection (PNG pHYs & JPEG JFIF APP0) ---

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Inserts a standard PNG pHYs chunk right after IHDR so photo labs & OS read exact DPI (default 300).
 */
export function injectPngDpi(pngBytes: Uint8Array, dpi: number = TARGET_DPI): Uint8Array {
  // Verify PNG signature (8 bytes) + IHDR chunk (25 bytes) = 33 bytes minimum
  if (pngBytes.length < 33 || pngBytes[0] !== 0x89 || pngBytes[1] !== 0x50) {
    return pngBytes;
  }

  const ppm = Math.round(dpi / 0.0254); // 300 DPI = 11811 pixels/meter
  const chunk = new Uint8Array(21); // 4 len + 4 type + 9 data + 4 crc
  const view = new DataView(chunk.buffer);
  view.setUint32(0, 9); // data length
  chunk[4] = 0x70; // p
  chunk[5] = 0x48; // H
  chunk[6] = 0x59; // Y
  chunk[7] = 0x73; // s
  view.setUint32(8, ppm);
  view.setUint32(12, ppm);
  chunk[16] = 1; // unit = meters
  view.setUint32(17, crc32(chunk.subarray(4, 17)));

  const out = new Uint8Array(pngBytes.length + chunk.length);
  out.set(pngBytes.subarray(0, 33), 0);
  out.set(chunk, 33);
  out.set(pngBytes.subarray(33), 33 + chunk.length);
  return out;
}

/**
 * Patches JFIF APP0 header density fields in a JPEG buffer to exact DPI (default 300).
 */
export function patchJpegDpi(jpegBytes: Uint8Array, dpi: number = TARGET_DPI): Uint8Array {
  if (jpegBytes.length < 20 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBytes;
  }
  // Check for JFIF APP0 marker immediately after SOI
  if (
    jpegBytes[2] === 0xff &&
    jpegBytes[3] === 0xe0 &&
    jpegBytes[6] === 0x4a && // J
    jpegBytes[7] === 0x46 && // F
    jpegBytes[8] === 0x49 && // I
    jpegBytes[9] === 0x46 && // F
    jpegBytes[10] === 0x00
  ) {
    const out = new Uint8Array(jpegBytes);
    out[13] = 1; // units: dots per inch
    out[14] = (dpi >> 8) & 0xff;
    out[15] = dpi & 0xff;
    out[16] = (dpi >> 8) & 0xff;
    out[17] = dpi & 0xff;
    return out;
  }
  return jpegBytes;
}

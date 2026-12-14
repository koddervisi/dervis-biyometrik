import type { BackgroundOption, PhotoPreset, PresetId, ToneState, TransformState } from '../types/photo';

export const TARGET_DPI = 300;
const MM_PER_INCH = 25.4;

export function mmToPx(mm: number, dpi: number = TARGET_DPI): number {
  return Math.round((mm / MM_PER_INCH) * dpi);
}

export const PHOTO_PRESETS: PhotoPreset[] = [
  {
    id: 'tr-biometric',
    name: 'Türkiye Biyometrik',
    usage: 'Pasaport · T.C. Kimlik',
    widthMm: 50,
    heightMm: 60,
    widthPx: mmToPx(50),
    heightPx: mmToPx(60),
    defaultSheetCount: 4,
    guides: {
      crownY: 0.11,
      eyeY: 0.44,
      chinY: 0.76,
      ovalWidthRatio: 0.56,
    },
  },
  {
    id: 'schengen',
    name: 'Schengen / Vize',
    usage: 'Vize · Ehliyet (ICAO)',
    widthMm: 35,
    heightMm: 45,
    widthPx: mmToPx(35),
    heightPx: mmToPx(45),
    defaultSheetCount: 6,
    guides: {
      crownY: 0.1,
      eyeY: 0.43,
      chinY: 0.78,
      ovalWidthRatio: 0.6,
    },
  },
  {
    id: 'vesikalik',
    name: 'Vesikalık / KPSS',
    usage: 'KPSS · Öğrenci · Kurum',
    widthMm: 45,
    heightMm: 60,
    widthPx: mmToPx(45),
    heightPx: mmToPx(60),
    defaultSheetCount: 4,
    guides: {
      crownY: 0.12,
      eyeY: 0.45,
      chinY: 0.74,
      ovalWidthRatio: 0.54,
    },
  },
];

export const PRESET_MAP: Record<PresetId, PhotoPreset> = {
  'tr-biometric': PHOTO_PRESETS[0],
  schengen: PHOTO_PRESETS[1],
  vesikalik: PHOTO_PRESETS[2],
};

export const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { id: 'white', label: 'Saf Beyaz', hex: '#FFFFFF', officialWhite: true },
  { id: 'light-gray', label: 'Açık Gri', hex: '#F1F3F5', officialWhite: false },
  { id: 'light-blue', label: 'Açık Mavi', hex: '#E8F1FA', officialWhite: false },
];

export const DEFAULT_TRANSFORM: TransformState = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  rotation: 0,
};

export const DEFAULT_TONE: ToneState = {
  brightness: 0,
  contrast: 0,
};

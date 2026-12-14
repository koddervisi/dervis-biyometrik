export type PresetId = 'tr-biometric' | 'schengen' | 'vesikalik';

export interface GuideRatios {
  crownY: number;
  eyeY: number;
  chinY: number;
  ovalWidthRatio: number;
}

export interface PhotoPreset {
  id: PresetId;
  name: string;
  usage: string;
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  defaultSheetCount: SheetCount;
  guides: GuideRatios;
}

export type BackgroundId = 'white' | 'light-gray' | 'light-blue';

export interface BackgroundOption {
  id: BackgroundId;
  label: string;
  hex: string;
  officialWhite: boolean;
}

export interface TransformState {
  offsetX: number;
  offsetY: number;
  zoom: number;
  rotation: number;
}

export interface ToneState {
  brightness: number;
  contrast: number;
}

export type SheetCount = 4 | 6;
export type SheetFormat = 'png' | 'jpg';
export type PreviewTab = 'single' | 'sheet';

export interface BgRemovalState {
  status: 'idle' | 'running' | 'done' | 'error';
  percent: number;
  stage: string;
  error: string | null;
}

export type ComplianceSeverity = 'pass' | 'warn' | 'fail';

export interface ComplianceCheck {
  id: 'background' | 'resolution' | 'aspect';
  label: string;
  status: ComplianceSeverity;
  detail: string;
}

export interface ComplianceReport {
  overall: ComplianceSeverity;
  effectiveDpi: number;
  bgWhiteness: number;
  checks: ComplianceCheck[];
}

export interface LoadedPhoto {
  fileName: string;
  originalUrl: string;
  originalImage: HTMLImageElement;
  cutoutUrl: string | null;
  cutoutImage: HTMLImageElement | null;
  width: number;
  height: number;
}

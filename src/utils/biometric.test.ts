import assert from 'node:assert/strict';
import { BACKGROUND_OPTIONS, DEFAULT_TRANSFORM, PRESET_MAP } from '../data/presets.ts';
import {
  checkFrameCoverage,
  computeEffectiveDpi,
  computeSheetLayout,
  evaluateCompliance,
  getSupportedSheetCounts,
  injectPngDpi,
  patchJpegDpi,
} from './biometric.ts';

// 1. Official 300 DPI pixel dimensions
assert.equal(PRESET_MAP['tr-biometric'].widthPx, 591);
assert.equal(PRESET_MAP['tr-biometric'].heightPx, 709);
assert.equal(PRESET_MAP.schengen.widthPx, 413);
assert.equal(PRESET_MAP.schengen.heightPx, 531);
assert.equal(PRESET_MAP.vesikalik.widthPx, 531);
assert.equal(PRESET_MAP.vesikalik.heightPx, 709);

// 2. Effective DPI calculation
const highDpi = computeEffectiveDpi(1800, 2400, PRESET_MAP['tr-biometric'], 1);
assert.ok(highDpi >= 900, `expected >=900 DPI, got ${highDpi}`);
const lowDpi = computeEffectiveDpi(300, 360, PRESET_MAP['tr-biometric'], 1);
assert.ok(lowDpi < 200, `expected <200 DPI, got ${lowDpi}`);

// 3. Sheet layout 1:1 physical bounds (never overflows 10x15 cm 300 DPI sheet)
for (const preset of Object.values(PRESET_MAP)) {
  for (const count of getSupportedSheetCounts(preset)) {
    const layout = computeSheetLayout(preset, count);
    assert.equal(layout.slots.length, count);
    for (const slot of layout.slots) {
      assert.ok(slot.x >= 0 && slot.y >= 0, 'slot origin non-negative');
      assert.ok(slot.x + slot.w <= layout.sheetW, 'slot fits horizontally');
      assert.ok(slot.y + slot.h <= layout.sheetH, 'slot fits vertically');
      assert.equal(slot.w, preset.widthPx);
      assert.equal(slot.h, preset.heightPx);
    }
  }
}
assert.deepEqual(getSupportedSheetCounts(PRESET_MAP.schengen), [4, 6]);
assert.deepEqual(getSupportedSheetCounts(PRESET_MAP['tr-biometric']), [4]);

// 4. Coverage & compliance checks
const covered = checkFrameCoverage(1200, 1600, PRESET_MAP['tr-biometric'], DEFAULT_TRANSFORM, false);
assert.equal(covered.fullyCovered, true);

const shiftedOut = checkFrameCoverage(
  1200,
  1600,
  PRESET_MAP['tr-biometric'],
  { ...DEFAULT_TRANSFORM, offsetX: 0.45 },
  false,
);
assert.equal(shiftedOut.fullyCovered, false);

const passReport = evaluateCompliance({
  imgW: 1200,
  imgH: 1600,
  preset: PRESET_MAP['tr-biometric'],
  transform: DEFAULT_TRANSFORM,
  hasCutout: true,
  bgOption: BACKGROUND_OPTIONS[0],
  bgWhiteness: 100,
});
assert.equal(passReport.overall, 'pass');

// 5. PNG pHYs 300 DPI metadata injection
const fakePng = new Uint8Array(40);
fakePng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
const pngWithDpi = injectPngDpi(fakePng, 300);
assert.equal(pngWithDpi.length, fakePng.length + 21);
const pngView = new DataView(pngWithDpi.buffer);
assert.equal(String.fromCharCode(...pngWithDpi.subarray(37, 41)), 'pHYs');
assert.equal(pngView.getUint32(41), 11811);
assert.equal(pngView.getUint32(45), 11811);
assert.equal(pngWithDpi[49], 1);

// 6. JPEG JFIF 300 DPI patch
const fakeJpeg = new Uint8Array(24);
fakeJpeg.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01], 0);
const jpegWithDpi = patchJpegDpi(fakeJpeg, 300);
assert.equal(jpegWithDpi[13], 1);
assert.equal((jpegWithDpi[14] << 8) | jpegWithDpi[15], 300);
assert.equal((jpegWithDpi[16] << 8) | jpegWithDpi[17], 300);

console.log('biometric self-check passed (6/6 assertions)');

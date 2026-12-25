/**
 * Local per-computer screen calibration & preview zoom preferences.
 * Stored SEPARATELY from bill calibration and NEVER included in Export/Import
 * or applied to printed bills / test sheets.
 */

export const SCREEN_CALIBRATION_STORAGE_KEY = 'epson_lq310_screen_calibration_v1';
export const LAST_ZOOM_STORAGE_KEY = 'epson_lq310_last_preview_zoom_v1';

export interface ScreenCalibration {
  measuredCm: number; // What the user measures with a ruler for the 10 cm bar
  screenScale: number; // 10 / measuredCm
}

export const DEFAULT_SCREEN_CALIBRATION: ScreenCalibration = {
  measuredCm: 10,
  screenScale: 1,
};

export function clampMeasuredCm(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 10;
  return Math.max(2, Math.min(30, Math.round(value * 100) / 100));
}

export function computeScreenScale(measuredCm: number): number {
  const safe = clampMeasuredCm(measuredCm);
  return 10 / safe;
}

export function loadScreenCalibration(): ScreenCalibration {
  try {
    const raw = localStorage.getItem(SCREEN_CALIBRATION_STORAGE_KEY);
    if (!raw) return DEFAULT_SCREEN_CALIBRATION;
    const parsed = JSON.parse(raw);
    const measured =
      typeof parsed?.measuredCm === 'number' ? clampMeasuredCm(parsed.measuredCm) : 10;
    return {
      measuredCm: measured,
      screenScale: computeScreenScale(measured),
    };
  } catch {
    return DEFAULT_SCREEN_CALIBRATION;
  }
}

export function saveScreenCalibration(measuredCm: number): ScreenCalibration {
  const safeMeasured = clampMeasuredCm(measuredCm);
  const cal: ScreenCalibration = {
    measuredCm: safeMeasured,
    screenScale: computeScreenScale(safeMeasured),
  };
  try {
    localStorage.setItem(SCREEN_CALIBRATION_STORAGE_KEY, JSON.stringify(cal));
  } catch {
    // Ignore storage errors (e.g. private mode quota)
  }
  return cal;
}

export function resetScreenCalibrationStorage(): ScreenCalibration {
  try {
    localStorage.removeItem(SCREEN_CALIBRATION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_SCREEN_CALIBRATION;
}

export function loadLastPreviewZoom(): number {
  try {
    const raw = localStorage.getItem(LAST_ZOOM_STORAGE_KEY);
    if (!raw) return 1;
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed < 0.25 || parsed > 3) return 1;
    return parsed;
  } catch {
    return 1;
  }
}

export function saveLastPreviewZoom(zoom: number): void {
  try {
    localStorage.setItem(LAST_ZOOM_STORAGE_KEY, String(zoom));
  } catch {
    // Ignore storage errors
  }
}

import { ItemOffsets } from './components/BillView';
import { ORIGIN_X_OFFSET_CM } from './layoutConfig';

export interface CalibrationConfig {
  globalOffsetX: number;
  globalOffsetY: number;
  originXOffsetCm: number;
  itemOffsets: ItemOffsets;
  normalFontSizePt: number;
  titleFontSizePt: number;
  netFontSizePt: number;
  fontScalePercent: number;
  spacingMode: 'lock' | 'scale';
  showGrid: boolean;
  showTestMarks: boolean;
  pageOrientation: 'landscape' | 'portrait';
  lockedItemIds?: Record<string, boolean>;
  snapToHalfMm?: boolean;
  lastSavedAt?: string;
}

export const DEFAULT_CALIBRATION: CalibrationConfig = {
  globalOffsetX: 0,
  globalOffsetY: 0,
  originXOffsetCm: ORIGIN_X_OFFSET_CM,
  itemOffsets: {},
  normalFontSizePt: 12,
  titleFontSizePt: 20,
  netFontSizePt: 15,
  fontScalePercent: 100,
  spacingMode: 'lock',
  showGrid: true,
  showTestMarks: false,
  pageOrientation: 'landscape',
  lockedItemIds: {},
  snapToHalfMm: false,
};

export const CALIBRATION_STORAGE_KEY = 'epson_lq310_saved_calibration_v2';

export function loadSavedCalibration(): { config: CalibrationConfig; savedAt: string | null } {
  try {
    const raw = localStorage.getItem(CALIBRATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        config: {
          globalOffsetX: typeof parsed.globalOffsetX === 'number' ? parsed.globalOffsetX : 0,
          globalOffsetY: typeof parsed.globalOffsetY === 'number' ? parsed.globalOffsetY : 0,
          originXOffsetCm:
            typeof parsed.originXOffsetCm === 'number' ? parsed.originXOffsetCm : ORIGIN_X_OFFSET_CM,
          itemOffsets:
            parsed.itemOffsets && typeof parsed.itemOffsets === 'object' ? parsed.itemOffsets : {},
          normalFontSizePt:
            typeof parsed.normalFontSizePt === 'number' ? parsed.normalFontSizePt : 12,
          titleFontSizePt:
            typeof parsed.titleFontSizePt === 'number' ? parsed.titleFontSizePt : 20,
          netFontSizePt:
            typeof parsed.netFontSizePt === 'number' ? parsed.netFontSizePt : 15,
          fontScalePercent:
            typeof parsed.fontScalePercent === 'number' ? parsed.fontScalePercent : 100,
          spacingMode: parsed.spacingMode === 'scale' ? 'scale' : 'lock',
          showGrid: typeof parsed.showGrid === 'boolean' ? parsed.showGrid : true,
          showTestMarks: typeof parsed.showTestMarks === 'boolean' ? parsed.showTestMarks : false,
          pageOrientation: parsed.pageOrientation === 'portrait' ? 'portrait' : 'landscape',
          lockedItemIds:
            parsed.lockedItemIds && typeof parsed.lockedItemIds === 'object'
              ? parsed.lockedItemIds
              : {},
          snapToHalfMm: typeof parsed.snapToHalfMm === 'boolean' ? parsed.snapToHalfMm : false,
        },
        savedAt: parsed.lastSavedAt || 'Loaded',
      };
    }

    // Fallback: check older individual keys from previous sessions
    const oldX = localStorage.getItem('epson_lq310_calibration_global_x');
    const oldY = localStorage.getItem('epson_lq310_calibration_global_y');
    const oldOrigin = localStorage.getItem('epson_lq310_origin_x_offset_cm');
    const oldItems = localStorage.getItem('epson_lq310_item_offsets');
    const oldOrientation = localStorage.getItem('epson_lq310_page_orientation');

    if (oldX !== null || oldY !== null || oldItems !== null) {
      const legacyConfig: CalibrationConfig = {
        globalOffsetX: oldX !== null ? parseFloat(oldX) || 0 : 0,
        globalOffsetY: oldY !== null ? parseFloat(oldY) || 0 : 0,
        originXOffsetCm: oldOrigin !== null ? parseFloat(oldOrigin) || 0 : ORIGIN_X_OFFSET_CM,
        itemOffsets: oldItems ? JSON.parse(oldItems) : {},
        normalFontSizePt: 12,
        titleFontSizePt: 20,
        netFontSizePt: 15,
        fontScalePercent: 100,
        spacingMode: 'lock',
        showGrid: true,
        showTestMarks: false,
        pageOrientation: oldOrientation === 'portrait' ? 'portrait' : 'landscape',
        lockedItemIds: {},
        snapToHalfMm: false,
      };
      return { config: legacyConfig, savedAt: 'Restored from previous session' };
    }
  } catch (err) {
    console.warn('Error reading calibration from localStorage:', err);
  }
  return { config: DEFAULT_CALIBRATION, savedAt: null };
}

export function saveCalibrationToStorage(config: CalibrationConfig): string {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const toSave = {
    ...config,
    lastSavedAt: timeStr,
  };
  localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(toSave));

  // Sync individual keys for backward compatibility
  localStorage.setItem('epson_lq310_calibration_global_x', String(config.globalOffsetX));
  localStorage.setItem('epson_lq310_calibration_global_y', String(config.globalOffsetY));
  localStorage.setItem('epson_lq310_origin_x_offset_cm', String(config.originXOffsetCm));
  localStorage.setItem('epson_lq310_item_offsets', JSON.stringify(config.itemOffsets));
  localStorage.setItem('epson_lq310_page_orientation', config.pageOrientation);

  return timeStr;
}

export function areConfigsEqual(a: CalibrationConfig, b: CalibrationConfig): boolean {
  if (Math.round(a.globalOffsetX * 100) !== Math.round(b.globalOffsetX * 100)) return false;
  if (Math.round(a.globalOffsetY * 100) !== Math.round(b.globalOffsetY * 100)) return false;
  if (Math.round(a.originXOffsetCm * 100) !== Math.round(b.originXOffsetCm * 100)) return false;
  if (Math.round((a.normalFontSizePt || 12) * 10) !== Math.round((b.normalFontSizePt || 12) * 10)) return false;
  if (Math.round((a.titleFontSizePt || 20) * 10) !== Math.round((b.titleFontSizePt || 20) * 10)) return false;
  if (Math.round((a.netFontSizePt || 15) * 10) !== Math.round((b.netFontSizePt || 15) * 10)) return false;
  if (Math.round((a.fontScalePercent || 100) * 10) !== Math.round((b.fontScalePercent || 100) * 10)) return false;
  if ((a.spacingMode || 'lock') !== (b.spacingMode || 'lock')) return false;
  if (a.showGrid !== b.showGrid) return false;
  if (a.showTestMarks !== b.showTestMarks) return false;
  if (a.pageOrientation !== b.pageOrientation) return false;
  if ((a.snapToHalfMm || false) !== (b.snapToHalfMm || false)) return false;

  const aLocked = Object.keys(a.lockedItemIds || {}).filter((k) => a.lockedItemIds?.[k]);
  const bLocked = Object.keys(b.lockedItemIds || {}).filter((k) => b.lockedItemIds?.[k]);
  if (aLocked.length !== bLocked.length) return false;
  for (const k of aLocked) {
    if (!b.lockedItemIds?.[k]) return false;
  }

  const aKeys = Object.keys(a.itemOffsets || {}).filter(
    (k) =>
      (a.itemOffsets[k]?.dx || 0) !== 0 ||
      (a.itemOffsets[k]?.dy || 0) !== 0 ||
      (a.itemOffsets[k]?.dpt || 0) !== 0
  );
  const bKeys = Object.keys(b.itemOffsets || {}).filter(
    (k) =>
      (b.itemOffsets[k]?.dx || 0) !== 0 ||
      (b.itemOffsets[k]?.dy || 0) !== 0 ||
      (b.itemOffsets[k]?.dpt || 0) !== 0
  );

  if (aKeys.length !== bKeys.length) return false;

  for (const k of aKeys) {
    const aItem = a.itemOffsets[k] || { dx: 0, dy: 0, dpt: 0 };
    const bItem = b.itemOffsets[k] || { dx: 0, dy: 0, dpt: 0 };
    if (Math.round(aItem.dx * 10) !== Math.round(bItem.dx * 10)) return false;
    if (Math.round(aItem.dy * 10) !== Math.round(bItem.dy * 10)) return false;
    if (Math.round((aItem.dpt || 0) * 10) !== Math.round((bItem.dpt || 0) * 10)) return false;
  }
  return true;
}

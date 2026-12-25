import {
  CalibrationConfig,
  DEFAULT_CALIBRATION,
  areConfigsEqual,
  loadSavedCalibration,
} from './calibrationStorage';
import { BILL } from './layoutConfig';
import { ItemOffsets } from './components/BillView';

export const PROFILES_STORAGE_KEY = 'epson_lq310_calibration_profiles_v1';
export const MAX_SNAPSHOTS = 10;

export interface ProfileSnapshot {
  id: string;
  timestamp: string; // ISO string
  timeLabel: string; // HH:MM:SS display
  label: string;
  values: CalibrationConfig;
}

export interface CalibrationProfile {
  id: string;
  name: string;
  createdAt: string;
  modifiedAt: string;
  lastSavedTime: string;
  isLocked: boolean;
  values: CalibrationConfig;
  snapshots: ProfileSnapshot[];
}

export interface ProfileStore {
  version: 1;
  profiles: CalibrationProfile[];
  activeProfileId: string;
  defaultProfileId: string | null;
}

export type CopyScope = 'all' | 'positions' | 'fonts' | 'globals';

export interface ProfileExportSingle {
  type: 'epson-lq310-profile';
  version: 1;
  exportedAt: string;
  printer: 'EPSON LQ-310';
  profile: {
    name: string;
    isLocked?: boolean;
    values: CalibrationConfig;
  };
}

export interface ProfileExportAll {
  type: 'epson-lq310-profiles-bundle';
  version: 1;
  exportedAt: string;
  printer: 'EPSON LQ-310';
  defaultProfileName?: string | null;
  profiles: Array<{
    name: string;
    isLocked?: boolean;
    values: CalibrationConfig;
  }>;
}

export interface ImportedProfileCandidate {
  name: string;
  isLocked: boolean;
  values: CalibrationConfig;
  isDefaultHint?: boolean;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `prof-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatTimeNow(date: Date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function cloneConfig(cfg: Partial<CalibrationConfig> | undefined): CalibrationConfig {
  const src = cfg || {};
  const rawOffsets =
    src.itemOffsets && typeof src.itemOffsets === 'object' ? src.itemOffsets : {};
  const cleanOffsets: ItemOffsets = {};
  for (const key of Object.keys(rawOffsets)) {
    const entry = rawOffsets[key];
    if (entry && typeof entry === 'object') {
      const dx = typeof entry.dx === 'number' && Number.isFinite(entry.dx) ? entry.dx : 0;
      const dy = typeof entry.dy === 'number' && Number.isFinite(entry.dy) ? entry.dy : 0;
      const dpt = typeof entry.dpt === 'number' && Number.isFinite(entry.dpt) ? entry.dpt : 0;
      if (dx !== 0 || dy !== 0 || dpt !== 0) {
        cleanOffsets[key] = { dx, dy, dpt };
      }
    }
  }

  const rawLocks =
    src.lockedItemIds && typeof src.lockedItemIds === 'object' ? src.lockedItemIds : {};
  const cleanLocks: Record<string, boolean> = {};
  for (const key of Object.keys(rawLocks)) {
    if (rawLocks[key]) cleanLocks[key] = true;
  }

  return {
    globalOffsetX:
      typeof src.globalOffsetX === 'number' && Number.isFinite(src.globalOffsetX)
        ? src.globalOffsetX
        : DEFAULT_CALIBRATION.globalOffsetX,
    globalOffsetY:
      typeof src.globalOffsetY === 'number' && Number.isFinite(src.globalOffsetY)
        ? src.globalOffsetY
        : DEFAULT_CALIBRATION.globalOffsetY,
    originXOffsetCm:
      typeof src.originXOffsetCm === 'number' && Number.isFinite(src.originXOffsetCm)
        ? src.originXOffsetCm
        : DEFAULT_CALIBRATION.originXOffsetCm,
    itemOffsets: cleanOffsets,
    normalFontSizePt:
      typeof src.normalFontSizePt === 'number' && Number.isFinite(src.normalFontSizePt)
        ? src.normalFontSizePt
        : DEFAULT_CALIBRATION.normalFontSizePt,
    titleFontSizePt:
      typeof src.titleFontSizePt === 'number' && Number.isFinite(src.titleFontSizePt)
        ? src.titleFontSizePt
        : DEFAULT_CALIBRATION.titleFontSizePt,
    netFontSizePt:
      typeof src.netFontSizePt === 'number' && Number.isFinite(src.netFontSizePt)
        ? src.netFontSizePt
        : DEFAULT_CALIBRATION.netFontSizePt,
    fontScalePercent:
      typeof src.fontScalePercent === 'number' && Number.isFinite(src.fontScalePercent)
        ? src.fontScalePercent
        : DEFAULT_CALIBRATION.fontScalePercent,
    spacingMode: src.spacingMode === 'scale' ? 'scale' : 'lock',
    showGrid: typeof src.showGrid === 'boolean' ? src.showGrid : DEFAULT_CALIBRATION.showGrid,
    showTestMarks:
      typeof src.showTestMarks === 'boolean'
        ? src.showTestMarks
        : DEFAULT_CALIBRATION.showTestMarks,
    pageOrientation: src.pageOrientation === 'portrait' ? 'portrait' : 'landscape',
    lockedItemIds: cleanLocks,
    snapToHalfMm: typeof src.snapToHalfMm === 'boolean' ? src.snapToHalfMm : false,
  };
}

export function createSnapshot(values: CalibrationConfig, label: string): ProfileSnapshot {
  const now = new Date();
  return {
    id: generateId(),
    timestamp: now.toISOString(),
    timeLabel: formatTimeNow(now),
    label,
    values: cloneConfig(values),
  };
}

export function appendSnapshot(
  existing: ProfileSnapshot[] | undefined,
  values: CalibrationConfig,
  label: string
): ProfileSnapshot[] {
  const list = Array.isArray(existing) ? existing : [];
  const cloned = cloneConfig(values);
  if (list.length > 0 && areConfigsEqual(list[0].values, cloned)) {
    return list.slice(0, MAX_SNAPSHOTS);
  }
  const snap = createSnapshot(cloned, label);
  return [snap, ...list].slice(0, MAX_SNAPSHOTS);
}

export function makeUniqueProfileName(baseName: string, existingNames: string[]): string {
  const trimmed = baseName.trim() || 'Profile';
  const lowerSet = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  if (!lowerSet.has(trimmed.toLowerCase())) return trimmed;
  let counter = 2;
  while (lowerSet.has(`${trimmed} (${counter})`.toLowerCase())) {
    counter += 1;
  }
  return `${trimmed} (${counter})`;
}

export function sanitizeFilename(name: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'profile';
}

export function createProfile(
  name: string,
  values: CalibrationConfig,
  isLocked = false
): CalibrationProfile {
  const now = new Date();
  const iso = now.toISOString();
  const cloned = cloneConfig(values);
  return {
    id: generateId(),
    name: name.trim() || 'Untitled Profile',
    createdAt: iso,
    modifiedAt: iso,
    lastSavedTime: formatTimeNow(now),
    isLocked,
    values: cloned,
    snapshots: [],
  };
}

export function saveProfileStore(store: ProfileStore): void {
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('Error saving profiles to localStorage:', err);
  }
}

export function loadProfileStore(): ProfileStore {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const profiles: CalibrationProfile[] = parsed.profiles.map((p: Partial<CalibrationProfile>) => {
          const now = new Date();
          const vals = cloneConfig(p.values);
          const snapshots: ProfileSnapshot[] = Array.isArray(p.snapshots)
            ? p.snapshots.slice(0, MAX_SNAPSHOTS).map((s) => ({
                id: typeof s.id === 'string' ? s.id : generateId(),
                timestamp: typeof s.timestamp === 'string' ? s.timestamp : now.toISOString(),
                timeLabel: typeof s.timeLabel === 'string' ? s.timeLabel : formatTimeNow(now),
                label: typeof s.label === 'string' ? s.label : 'Saved version',
                values: cloneConfig(s.values),
              }))
            : [];
          return {
            id: typeof p.id === 'string' && p.id ? p.id : generateId(),
            name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Profile',
            createdAt: typeof p.createdAt === 'string' ? p.createdAt : now.toISOString(),
            modifiedAt: typeof p.modifiedAt === 'string' ? p.modifiedAt : now.toISOString(),
            lastSavedTime:
              typeof p.lastSavedTime === 'string' && p.lastSavedTime
                ? p.lastSavedTime
                : formatTimeNow(now),
            isLocked: !!p.isLocked,
            values: vals,
            snapshots,
          };
        });

        const hasDefault =
          parsed.defaultProfileId && profiles.some((p) => p.id === parsed.defaultProfileId);
        const hasActive =
          parsed.activeProfileId && profiles.some((p) => p.id === parsed.activeProfileId);

        // On login load: default profile loads automatically; if none marked, last used profile loads
        const startupActiveId = hasDefault
          ? parsed.defaultProfileId
          : hasActive
          ? parsed.activeProfileId
          : profiles[0].id;

        return {
          version: 1,
          profiles,
          activeProfileId: startupActiveId,
          defaultProfileId: hasDefault ? parsed.defaultProfileId : null,
        };
      }
    }
  } catch (err) {
    console.warn('Error loading profiles from localStorage:', err);
  }

  // First run: migrate from previous saved calibration (if any), else factory defaults
  const legacy = loadSavedCalibration();
  const initialProfile = createProfile('Default', legacy.config, false);
  if (legacy.savedAt) {
    initialProfile.lastSavedTime = legacy.savedAt;
  }
  const initialStore: ProfileStore = {
    version: 1,
    profiles: [initialProfile],
    activeProfileId: initialProfile.id,
    defaultProfileId: initialProfile.id,
  };
  saveProfileStore(initialStore);
  return initialStore;
}

export function applyCopiedValues(
  target: CalibrationConfig,
  source: CalibrationConfig,
  scope: CopyScope
): CalibrationConfig {
  const t = cloneConfig(target);
  const s = cloneConfig(source);

  if (scope === 'all') {
    return s;
  }

  if (scope === 'globals') {
    return {
      ...t,
      globalOffsetX: s.globalOffsetX,
      globalOffsetY: s.globalOffsetY,
      originXOffsetCm: s.originXOffsetCm,
    };
  }

  if (scope === 'positions') {
    const mergedOffsets: ItemOffsets = {};
    const keys = new Set([...Object.keys(t.itemOffsets), ...Object.keys(s.itemOffsets)]);
    keys.forEach((k) => {
      const dx = s.itemOffsets[k]?.dx || 0;
      const dy = s.itemOffsets[k]?.dy || 0;
      const dpt = t.itemOffsets[k]?.dpt || 0;
      if (dx !== 0 || dy !== 0 || dpt !== 0) {
        mergedOffsets[k] = { dx, dy, dpt };
      }
    });
    return {
      ...t,
      itemOffsets: mergedOffsets,
    };
  }

  // scope === 'fonts'
  const mergedOffsets: ItemOffsets = {};
  const keys = new Set([...Object.keys(t.itemOffsets), ...Object.keys(s.itemOffsets)]);
  keys.forEach((k) => {
    const dx = t.itemOffsets[k]?.dx || 0;
    const dy = t.itemOffsets[k]?.dy || 0;
    const dpt = s.itemOffsets[k]?.dpt || 0;
    if (dx !== 0 || dy !== 0 || dpt !== 0) {
      mergedOffsets[k] = { dx, dy, dpt };
    }
  });
  return {
    ...t,
    normalFontSizePt: s.normalFontSizePt,
    titleFontSizePt: s.titleFontSizePt,
    netFontSizePt: s.netFontSizePt,
    fontScalePercent: s.fontScalePercent,
    spacingMode: s.spacingMode,
    itemOffsets: mergedOffsets,
  };
}

export interface ProfileDiffItem {
  id: string;
  label: string;
  dxA: number;
  dxB: number;
  dyA: number;
  dyB: number;
  dptA: number;
  dptB: number;
}

export interface ProfileDiffResult {
  globals: Array<{ label: string; a: string; b: string }>;
  itemDiffs: ProfileDiffItem[];
}

export function compareProfiles(a: CalibrationConfig, b: CalibrationConfig): ProfileDiffResult {
  const globals: Array<{ label: string; a: string; b: string }> = [];

  if (Math.round(a.globalOffsetX * 100) !== Math.round(b.globalOffsetX * 100)) {
    globals.push({
      label: 'Global X (mm)',
      a: `${a.globalOffsetX.toFixed(2)} mm`,
      b: `${b.globalOffsetX.toFixed(2)} mm`,
    });
  }
  if (Math.round(a.globalOffsetY * 100) !== Math.round(b.globalOffsetY * 100)) {
    globals.push({
      label: 'Global Y (mm)',
      a: `${a.globalOffsetY.toFixed(2)} mm`,
      b: `${b.globalOffsetY.toFixed(2)} mm`,
    });
  }
  if (Math.round(a.originXOffsetCm * 100) !== Math.round(b.originXOffsetCm * 100)) {
    globals.push({
      label: 'Sprocket Strip (cm)',
      a: `${a.originXOffsetCm.toFixed(2)} cm`,
      b: `${b.originXOffsetCm.toFixed(2)} cm`,
    });
  }
  if (Math.round(a.normalFontSizePt * 10) !== Math.round(b.normalFontSizePt * 10)) {
    globals.push({
      label: 'Normal Text (pt)',
      a: `${a.normalFontSizePt.toFixed(1)} pt`,
      b: `${b.normalFontSizePt.toFixed(1)} pt`,
    });
  }
  if (Math.round(a.titleFontSizePt * 10) !== Math.round(b.titleFontSizePt * 10)) {
    globals.push({
      label: 'Title Text (pt)',
      a: `${a.titleFontSizePt.toFixed(1)} pt`,
      b: `${b.titleFontSizePt.toFixed(1)} pt`,
    });
  }
  if (Math.round(a.netFontSizePt * 10) !== Math.round(b.netFontSizePt * 10)) {
    globals.push({
      label: 'Net Weight Text (pt)',
      a: `${a.netFontSizePt.toFixed(1)} pt`,
      b: `${b.netFontSizePt.toFixed(1)} pt`,
    });
  }
  if (Math.round(a.fontScalePercent * 10) !== Math.round(b.fontScalePercent * 10)) {
    globals.push({
      label: 'Text Scale (%)',
      a: `${a.fontScalePercent}%`,
      b: `${b.fontScalePercent}%`,
    });
  }
  if (a.spacingMode !== b.spacingMode) {
    globals.push({
      label: 'Character Spacing',
      a: a.spacingMode === 'lock' ? 'Lock to 10 CPI' : 'Scale with font',
      b: b.spacingMode === 'lock' ? 'Lock to 10 CPI' : 'Scale with font',
    });
  }

  const itemDiffs: ProfileDiffItem[] = [];
  for (const item of BILL) {
    const aOff = a.itemOffsets?.[item.id] || { dx: 0, dy: 0, dpt: 0 };
    const bOff = b.itemOffsets?.[item.id] || { dx: 0, dy: 0, dpt: 0 };
    const dxA = aOff.dx || 0;
    const dxB = bOff.dx || 0;
    const dyA = aOff.dy || 0;
    const dyB = bOff.dy || 0;
    const dptA = aOff.dpt || 0;
    const dptB = bOff.dpt || 0;

    if (
      Math.round(dxA * 100) !== Math.round(dxB * 100) ||
      Math.round(dyA * 100) !== Math.round(dyB * 100) ||
      Math.round(dptA * 10) !== Math.round(dptB * 10)
    ) {
      itemDiffs.push({
        id: item.id,
        label: item.text || `field:${item.field}`,
        dxA,
        dxB,
        dyA,
        dyB,
        dptA,
        dptB,
      });
    }
  }

  return { globals, itemDiffs };
}

export function triggerJsonDownload(data: unknown, filename: string): void {
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSingleProfile(profile: CalibrationProfile): void {
  const payload: ProfileExportSingle = {
    type: 'epson-lq310-profile',
    version: 1,
    exportedAt: new Date().toISOString(),
    printer: 'EPSON LQ-310',
    profile: {
      name: profile.name,
      isLocked: profile.isLocked,
      values: cloneConfig(profile.values),
    },
  };
  triggerJsonDownload(payload, `${sanitizeFilename(profile.name)}.json`);
}

export function exportAllProfiles(store: ProfileStore): void {
  const defaultProf = store.profiles.find((p) => p.id === store.defaultProfileId);
  const payload: ProfileExportAll = {
    type: 'epson-lq310-profiles-bundle',
    version: 1,
    exportedAt: new Date().toISOString(),
    printer: 'EPSON LQ-310',
    defaultProfileName: defaultProf ? defaultProf.name : null,
    profiles: store.profiles.map((p) => ({
      name: p.name,
      isLocked: p.isLocked,
      values: cloneConfig(p.values),
    })),
  };
  triggerJsonDownload(
    payload,
    `epson-lq310-all-profiles-${new Date().toISOString().slice(0, 10)}.json`
  );
}

export function parseImportedProfilesFile(raw: unknown): ImportedProfileCandidate[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  // Bundle of all profiles
  if (obj.type === 'epson-lq310-profiles-bundle' && Array.isArray(obj.profiles)) {
    const defaultName =
      typeof obj.defaultProfileName === 'string' ? obj.defaultProfileName.trim() : null;
    const list: ImportedProfileCandidate[] = [];
    for (const entry of obj.profiles) {
      if (entry && typeof entry === 'object') {
        const e = entry as Record<string, unknown>;
        const name = typeof e.name === 'string' && e.name.trim() ? e.name.trim() : 'Imported Profile';
        list.push({
          name,
          isLocked: !!e.isLocked,
          values: cloneConfig(e.values as Partial<CalibrationConfig>),
          isDefaultHint: defaultName !== null && name.toLowerCase() === defaultName.toLowerCase(),
        });
      }
    }
    return list.length > 0 ? list : null;
  }

  // Single profile file
  if (obj.type === 'epson-lq310-profile' && obj.profile && typeof obj.profile === 'object') {
    const p = obj.profile as Record<string, unknown>;
    const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Imported Profile';
    return [
      {
        name,
        isLocked: !!p.isLocked,
        values: cloneConfig(p.values as Partial<CalibrationConfig>),
      },
    ];
  }

  // Legacy single flat CalibrationConfig file
  if (
    typeof obj.globalOffsetX === 'number' ||
    typeof obj.globalOffsetY === 'number' ||
    (obj.itemOffsets && typeof obj.itemOffsets === 'object')
  ) {
    return [
      {
        name: 'Imported Calibration',
        isLocked: false,
        values: cloneConfig(obj as Partial<CalibrationConfig>),
      },
    ];
  }

  return null;
}

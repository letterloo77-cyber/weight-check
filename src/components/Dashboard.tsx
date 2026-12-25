import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Scale,
  Printer,
  RotateCcw,
  LogOut,
  Truck,
  AlertTriangle,
  FileText,
  Sliders,
  Sparkles,
  Lock,
  Star,
} from 'lucide-react';
import {
  BILL,
  BillFormData,
  INITIAL_FORM_DATA,
  SAMPLE_DATA,
  formatDateDDMMYY,
  formatTime12Hour,
  formatWeight,
} from '../layoutConfig';
import { BillView, ItemOffsets } from './BillView';
import { CalibrationPanel } from './CalibrationPanel';
import {
  ImportConflictModal,
  ResetProfileConfirmModal,
} from './ProfileBar';
import { PrintInstructionsCard } from './PrintInstructionsCard';
import {
  CalibrationConfig,
  DEFAULT_CALIBRATION,
  areConfigsEqual,
} from '../calibrationStorage';
import {
  CalibrationProfile,
  CopyScope,
  ImportedProfileCandidate,
  ProfileStore,
  appendSnapshot,
  applyCopiedValues,
  cloneConfig,
  createProfile,
  exportAllProfiles,
  exportSingleProfile,
  formatTimeNow,
  loadProfileStore,
  makeUniqueProfileName,
  saveProfileStore,
} from '../profileStorage';
import {
  ScreenCalibration,
  loadScreenCalibration,
  saveScreenCalibration,
  resetScreenCalibrationStorage,
  loadLastPreviewZoom,
  saveLastPreviewZoom,
} from '../screenCalibration';

interface DashboardProps {
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
  // Form state: NEVER stored in localStorage
  const [formData, setFormData] = useState<BillFormData>(INITIAL_FORM_DATA);

  // Load calibration profiles store from localStorage (migrates legacy saved calibration into "Default" on first run)
  // On login mount: default profile loads automatically; if none marked, last used profile loads.
  const [profileStore, setProfileStore] = useState<ProfileStore>(() => loadProfileStore());
  const profileStoreRef = useRef<ProfileStore>(profileStore);
  profileStoreRef.current = profileStore;

  const activeProfile: CalibrationProfile =
    profileStore.profiles.find((p) => p.id === profileStore.activeProfileId) ||
    profileStore.profiles[0];
  const isProfileLocked = activeProfile.isLocked;
  const isActiveDefault = activeProfile.id === profileStore.defaultProfileId;

  const initialValues = activeProfile.values;

  // Active working calibration state (updates preview instantly as user types or clicks)
  const [globalOffsetX, setGlobalOffsetX] = useState<number>(initialValues.globalOffsetX);
  const [globalOffsetY, setGlobalOffsetY] = useState<number>(initialValues.globalOffsetY);
  const [originXOffsetCm, setOriginXOffsetCm] = useState<number>(initialValues.originXOffsetCm);
  const [itemOffsets, setItemOffsets] = useState<ItemOffsets>(() =>
    JSON.parse(JSON.stringify(initialValues.itemOffsets || {}))
  );
  const [normalFontSizePt, setNormalFontSizePt] = useState<number>(
    initialValues.normalFontSizePt ?? DEFAULT_CALIBRATION.normalFontSizePt
  );
  const [titleFontSizePt, setTitleFontSizePt] = useState<number>(
    initialValues.titleFontSizePt ?? DEFAULT_CALIBRATION.titleFontSizePt
  );
  const [netFontSizePt, setNetFontSizePt] = useState<number>(
    initialValues.netFontSizePt ?? DEFAULT_CALIBRATION.netFontSizePt
  );
  const [fontScalePercent, setFontScalePercent] = useState<number>(
    initialValues.fontScalePercent ?? DEFAULT_CALIBRATION.fontScalePercent
  );
  const [spacingMode, setSpacingMode] = useState<'lock' | 'scale'>(
    initialValues.spacingMode ?? DEFAULT_CALIBRATION.spacingMode
  );
  const [showGrid, setShowGrid] = useState<boolean>(initialValues.showGrid);
  const [showTestMarks, setShowTestMarks] = useState<boolean>(initialValues.showTestMarks);
  const [pageOrientation, setPageOrientation] = useState<'landscape' | 'portrait'>(
    initialValues.pageOrientation
  );
  const [lockedItemIds, setLockedItemIds] = useState<Record<string, boolean>>(() => ({
    ...(initialValues.lockedItemIds || {}),
  }));
  const [snapToHalfMm, setSnapToHalfMm] = useState<boolean>(initialValues.snapToHalfMm || false);

  // Per-profile session baseline for "Revert" button
  const sessionBaselineRef = useRef<Record<string, CalibrationConfig>>({
    [activeProfile.id]: cloneConfig(initialValues),
  });

  // Per-profile Undo / Redo history stacks (up to 100 steps each)
  const [historyByProfile, setHistoryByProfile] = useState<
    Record<string, { stack: ItemOffsets[]; index: number }>
  >(() => ({
    [activeProfile.id]: {
      stack: [JSON.parse(JSON.stringify(initialValues.itemOffsets || {}))],
      index: 0,
    },
  }));

  const activeHistory = historyByProfile[activeProfile.id] || {
    stack: [JSON.parse(JSON.stringify(initialValues.itemOffsets || {}))],
    index: 0,
  };

  const pushHistory = useCallback(
    (newOffsets: ItemOffsets, targetProfileId?: string) => {
      const pid = targetProfileId || profileStoreRef.current.activeProfileId;
      setHistoryByProfile((prev) => {
        const cur = prev[pid] || { stack: [{}], index: 0 };
        const nextStack = cur.stack.slice(0, cur.index + 1);
        nextStack.push(JSON.parse(JSON.stringify(newOffsets || {})));
        if (nextStack.length > 100) nextStack.shift();
        const nextIndex = nextStack.length - 1;
        return {
          ...prev,
          [pid]: { stack: nextStack, index: nextIndex },
        };
      });
    },
    []
  );

  const handleUndo = () => {
    if (isProfileLocked) return;
    if (activeHistory.index > 0) {
      const prevIdx = activeHistory.index - 1;
      const target = activeHistory.stack[prevIdx];
      setHistoryByProfile((prev) => ({
        ...prev,
        [activeProfile.id]: { stack: activeHistory.stack, index: prevIdx },
      }));
      setItemOffsets(JSON.parse(JSON.stringify(target)));
    }
  };

  const handleRedo = () => {
    if (isProfileLocked) return;
    if (activeHistory.index < activeHistory.stack.length - 1) {
      const nextIdx = activeHistory.index + 1;
      const target = activeHistory.stack[nextIdx];
      setHistoryByProfile((prev) => ({
        ...prev,
        [activeProfile.id]: { stack: activeHistory.stack, index: nextIdx },
      }));
      setItemOffsets(JSON.parse(JSON.stringify(target)));
    }
  };

  const canUndo = activeHistory.index > 0;
  const canRedo = activeHistory.index < activeHistory.stack.length - 1;

  // Profile UI status & modal states (in-memory only)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [profileStatusMessage, setProfileStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);

  // Import conflict queue state
  const [importQueue, setImportQueue] = useState<{
    candidates: ImportedProfileCandidate[];
    index: number;
    defaultNameHint: string | null;
  } | null>(null);

  // Non-default profile print confirmation (in-memory per session)
  const [skipNonDefaultPrintConfirm, setSkipNonDefaultPrintConfirm] = useState(false);
  const [showNonDefaultPrintModal, setShowNonDefaultPrintModal] = useState(false);
  const [dontAskAgainChecked, setDontAskAgainChecked] = useState(false);

  const showStatus = useCallback(
    (type: 'success' | 'error' | 'info', text: string) => {
      setProfileStatusMessage({ type, text });
    },
    []
  );

  // Ref for auto-save debounce timer so switching profiles flushes strictly to the OLD profile id
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{
    profileId: string;
    config: CalibrationConfig;
  } | null>(null);

  // Central synchronous store updater that persists immediately to localStorage
  const commitStore = useCallback((nextStore: ProfileStore) => {
    profileStoreRef.current = nextStore;
    saveProfileStore(nextStore);
    setProfileStore(nextStore);
  }, []);

  const loadConfigIntoWorkingState = useCallback((cfg: CalibrationConfig) => {
    const clean = cloneConfig(cfg);
    setGlobalOffsetX(clean.globalOffsetX);
    setGlobalOffsetY(clean.globalOffsetY);
    setOriginXOffsetCm(clean.originXOffsetCm);
    setItemOffsets(JSON.parse(JSON.stringify(clean.itemOffsets || {})));
    setNormalFontSizePt(clean.normalFontSizePt);
    setTitleFontSizePt(clean.titleFontSizePt);
    setNetFontSizePt(clean.netFontSizePt);
    setFontScalePercent(clean.fontScalePercent);
    setSpacingMode(clean.spacingMode);
    setShowGrid(clean.showGrid);
    setShowTestMarks(clean.showTestMarks);
    setPageOrientation(clean.pageOrientation);
    setLockedItemIds({ ...(clean.lockedItemIds || {}) });
    setSnapToHalfMm(!!clean.snapToHalfMm);
  }, []);

  // Flush any queued debounced edit into the OLD active profile id before switching/exporting/etc.
  const flushPendingSave = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;

    const currentStore = profileStoreRef.current;
    const target = currentStore.profiles.find((p) => p.id === pending.profileId);
    if (!target || target.isLocked) {
      setSaveStatus('saved');
      return;
    }

    const cleanNext = cloneConfig(pending.config);
    if (areConfigsEqual(cleanNext, target.values)) {
      setSaveStatus('saved');
      return;
    }

    const now = new Date();
    const updatedProfiles = currentStore.profiles.map((p) => {
      if (p.id !== pending.profileId) return p;
      return {
        ...p,
        modifiedAt: now.toISOString(),
        lastSavedTime: formatTimeNow(now),
        values: cleanNext,
        snapshots: appendSnapshot(p.snapshots, p.values, 'Before auto-save'),
      };
    });

    commitStore({
      ...currentStore,
      profiles: updatedProfiles,
    });
    setSaveStatus('saved');
  }, [commitStore]);

  // Ensure pending edits are flushed on unmount / page unload
  useEffect(() => {
    const handleUnload = () => flushPendingSave();
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  // Partial offset updater for live moving and resizing
  const handleUpdateItemOffset = (
    itemId: string,
    patch: Partial<{ dx: number; dy: number; dpt: number }>
  ) => {
    if (isProfileLocked) return;
    setItemOffsets((prev) => {
      const current = prev[itemId] || { dx: 0, dy: 0, dpt: 0 };
      return {
        ...prev,
        [itemId]: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const handleDragEnd = () => {
    if (isProfileLocked) return;
    pushHistory(itemOffsets);
  };

  const handleResetSingleItem = (itemId: string) => {
    if (isProfileLocked) return;
    const nextOffsets = { ...itemOffsets };
    delete nextOffsets[itemId];
    setItemOffsets(nextOffsets);
    pushHistory(nextOffsets);
  };

  const handleToggleLockItem = (itemId: string) => {
    if (isProfileLocked) return;
    setLockedItemIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  // UI Preview States
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  // Always start at 100% (1:1 actual size) after login; remember last used zoom level separately
  const [previewZoom, setPreviewZoom] = useState<number>(1.0);
  const [lastRememberedZoom, setLastRememberedZoom] = useState<number>(() =>
    loadLastPreviewZoom()
  );
  // Per-computer screen calibration (stored separately, NEVER included in Export/Import or print)
  const [screenCal, setScreenCal] = useState<ScreenCalibration>(() => loadScreenCalibration());
  const [isBrowserZoomed, setIsBrowserZoomed] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'form' | 'calibration'>('form');

  const updatePreviewZoom = (nextZoom: number) => {
    setPreviewZoom(nextZoom);
    setLastRememberedZoom(nextZoom);
    saveLastPreviewZoom(nextZoom);
  };

  const handleChangeMeasuredCm = (measured: number) => {
    const saved = saveScreenCalibration(measured);
    setScreenCal(saved);
  };

  const handleResetScreenCalibration = () => {
    const reset = resetScreenCalibrationStorage();
    setScreenCal(reset);
  };

  // Detect browser zoom != 100% using outer/inner width (top-level), visualViewport scale, and DPR change
  useEffect(() => {
    const initialDpr = window.devicePixelRatio || 1;
    const checkZoom = () => {
      let zoomed = false;

      // Visual viewport pinch/zoom check
      if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > 0.03) {
        zoomed = true;
      }

      // Top-level outerWidth vs innerWidth ratio (skip inside iframes where outerWidth > innerWidth naturally)
      try {
        if (
          window.self === window.top &&
          window.outerWidth > 0 &&
          window.innerWidth > 0
        ) {
          const ratio = window.outerWidth / window.innerWidth;
          if (Math.abs(ratio - 1) > 0.05) {
            zoomed = true;
          }
        }
      } catch {
        // Cross-origin iframe access denied; rely on DPR change and visualViewport
      }

      // DPR change relative to session start (catches Ctrl+/- even inside iframes)
      const currentDpr = window.devicePixelRatio || 1;
      if (Math.abs(currentDpr - initialDpr) > 0.02) {
        zoomed = true;
      }

      setIsBrowserZoomed(zoomed);
    };

    checkZoom();
    window.addEventListener('resize', checkZoom);
    window.visualViewport?.addEventListener('resize', checkZoom);
    return () => {
      window.removeEventListener('resize', checkZoom);
      window.visualViewport?.removeEventListener('resize', checkZoom);
    };
  }, []);

  const currentConfig: CalibrationConfig = {
    globalOffsetX,
    globalOffsetY,
    originXOffsetCm,
    itemOffsets,
    normalFontSizePt,
    titleFontSizePt,
    netFontSizePt,
    fontScalePercent,
    spacingMode,
    showGrid,
    showTestMarks,
    pageOrientation,
    lockedItemIds,
    snapToHalfMm,
  };

  // Auto-save edits strictly into the ACTIVE profile, 300 ms after the last change
  useEffect(() => {
    const currentStore = profileStoreRef.current;
    const target = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!target || target.isLocked) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      pendingSaveRef.current = null;
      setSaveStatus('saved');
      return;
    }

    if (areConfigsEqual(currentConfig, target.values)) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      pendingSaveRef.current = null;
      setSaveStatus('saved');
      return;
    }

    pendingSaveRef.current = {
      profileId: target.id,
      config: cloneConfig(currentConfig),
    };
    setSaveStatus('saving');

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      flushPendingSave();
    }, 300);
  }, [
    globalOffsetX,
    globalOffsetY,
    originXOffsetCm,
    itemOffsets,
    normalFontSizePt,
    titleFontSizePt,
    netFontSizePt,
    fontScalePercent,
    spacingMode,
    showGrid,
    showTestMarks,
    pageOrientation,
    lockedItemIds,
    snapToHalfMm,
    activeProfile.id,
    activeProfile.isLocked,
    flushPendingSave,
  ]);

  const activeBaseline = sessionBaselineRef.current[activeProfile.id] || activeProfile.values;
  const canRevert = !areConfigsEqual(currentConfig, activeBaseline);

  // Global Keyboard Navigation for selected item & Undo/Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');

      // Undo / Redo shortcuts (Ctrl+Z / Cmd+Z, Ctrl+Shift+Z / Cmd+Shift+Z, Ctrl+Y)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (!isInput) {
          e.preventDefault();
          if (e.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (!isInput) {
          e.preventDefault();
          handleRedo();
          return;
        }
      }

      if (!selectedItemId) return;
      if (isInput) return;

      // Esc: deselect
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedItemId(null);
        return;
      }

      // Tab / Shift+Tab: cycle through bill items
      if (e.key === 'Tab') {
        e.preventDefault();
        const currentIdx = BILL.findIndex((b) => b.id === selectedItemId);
        if (currentIdx !== -1) {
          const nextIdx = (currentIdx + (e.shiftKey ? -1 : 1) + BILL.length) % BILL.length;
          setSelectedItemId(BILL[nextIdx].id);
        }
        return;
      }

      // Arrow keys: move selected item (0.1 mm, Shift = 1 mm, Alt = 0.01 mm)
      // Holding key repeats smoothly. Prevent page scrolling!
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        if (isProfileLocked || lockedItemIds[selectedItemId]) return;

        const step = e.altKey ? 0.01 : e.shiftKey ? 1.0 : 0.1;
        let dxDelta = 0;
        let dyDelta = 0;

        if (e.key === 'ArrowLeft') dxDelta = -step;
        if (e.key === 'ArrowRight') dxDelta = step;
        if (e.key === 'ArrowUp') dyDelta = -step;
        if (e.key === 'ArrowDown') dyDelta = step;

        const cur = itemOffsets[selectedItemId] || { dx: 0, dy: 0, dpt: 0 };
        const nextOffsets = {
          ...itemOffsets,
          [selectedItemId]: {
            ...cur,
            dx: Math.round((cur.dx + dxDelta) * 100) / 100,
            dy: Math.round((cur.dy + dyDelta) * 100) / 100,
          },
        };
        setItemOffsets(nextOffsets);
        pushHistory(nextOffsets);
        return;
      }

      // Font size keyboard shortcuts: + / = or - / _
      // (+ / -: 0.5 pt, Shift + / -: 0.1 pt)
      if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') {
        e.preventDefault();
        if (isProfileLocked || lockedItemIds[selectedItemId]) return;

        const step = e.shiftKey ? 0.1 : 0.5;
        const isIncrease = e.key === '+' || e.key === '=';
        const delta = isIncrease ? step : -step;

        const cur = itemOffsets[selectedItemId] || { dx: 0, dy: 0, dpt: 0 };
        const nextOffsets = {
          ...itemOffsets,
          [selectedItemId]: {
            ...cur,
            dpt: Math.round(((cur.dpt || 0) + delta) * 10) / 10,
          },
        };
        setItemOffsets(nextOffsets);
        pushHistory(nextOffsets);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemId, itemOffsets, lockedItemIds, isProfileLocked, activeHistory, pushHistory]);

  // Strip page title during printing to prevent browser header output
  useEffect(() => {
    let savedTitle = '';
    const handleBeforePrint = () => {
      savedTitle = document.title;
      document.title = ' ';
    };
    const handleAfterPrint = () => {
      document.title = savedTitle || 'EPSON LQ-310 Weighbridge Bill Printer';
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  // Form field updater (auto uppercase for text)
  const updateField = (key: keyof BillFormData, val: string | boolean) => {
    setFormData((prev) => ({
      ...prev,
      [key]: typeof val === 'string' ? val.toUpperCase() : val,
    }));
  };

  // Calculations
  const w1Val = parseFloat(String(formData.w1Wt).replace(/[^0-9.-]/g, ''));
  const w2Val = parseFloat(String(formData.w2Wt).replace(/[^0-9.-]/g, ''));
  const hasW1 = !isNaN(w1Val) && formData.w1Wt !== '';
  const hasW2 = !isNaN(w2Val) && formData.w2Wt !== '';
  const hasBothWeights = hasW1 && hasW2;
  const netWeight = hasBothWeights ? w1Val - w2Val : null;
  const isNetNegative = netWeight !== null && netWeight < 0;

  // Form completion check
  const isFormComplete =
    formData.customer.trim() !== '' &&
    formData.product.trim() !== '' &&
    formData.vehicle.trim() !== '' &&
    formData.w1Date.trim() !== '' &&
    formData.w1Time.trim() !== '' &&
    formData.w1Cons.trim() !== '' &&
    hasW1 &&
    formData.w2Date.trim() !== '' &&
    formData.w2Time.trim() !== '' &&
    formData.w2Cons.trim() !== '' &&
    hasW2 &&
    !isNetNegative;

  // Execute the actual browser print
  const executeBillPrint = () => {
    flushPendingSave();
    setShowTestMarks(false);
    const savedTitle = document.title;
    document.title = ' ';
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = savedTitle || 'EPSON LQ-310 Weighbridge Bill Printer';
      }, 800);
    }, 60);
  };

  // Print Bill handler (checks for non-default profile confirmation)
  const handlePrintBill = () => {
    if (!isFormComplete) return;
    if (!isActiveDefault && !skipNonDefaultPrintConfirm) {
      setDontAskAgainChecked(false);
      setShowNonDefaultPrintModal(true);
      return;
    }
    executeBillPrint();
  };

  const handleConfirmNonDefaultPrint = () => {
    if (dontAskAgainChecked) {
      setSkipNonDefaultPrintConfirm(true);
    }
    setShowNonDefaultPrintModal(false);
    executeBillPrint();
  };

  // Print Test Sheet handler
  const handlePrintTestSheet = () => {
    flushPendingSave();
    setShowTestMarks(true);
    if (!formData.customer) {
      setFormData(SAMPLE_DATA);
    }
    const savedTitle = document.title;
    document.title = ' ';
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = savedTitle || 'EPSON LQ-310 Weighbridge Bill Printer';
      }, 800);
    }, 150);
  };

  // Profile Management Handlers
  const handleSelectProfile = (profileId: string) => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    if (profileId === currentStore.activeProfileId) return;
    const nextProf = currentStore.profiles.find((p) => p.id === profileId);
    if (!nextProf) return;

    const nextStore: ProfileStore = {
      ...currentStore,
      activeProfileId: nextProf.id,
    };
    commitStore(nextStore);

    if (!sessionBaselineRef.current[nextProf.id]) {
      sessionBaselineRef.current[nextProf.id] = cloneConfig(nextProf.values);
    }
    setHistoryByProfile((prev) =>
      prev[nextProf.id]
        ? prev
        : {
            ...prev,
            [nextProf.id]: {
              stack: [JSON.parse(JSON.stringify(nextProf.values.itemOffsets || {}))],
              index: 0,
            },
          }
    );
    loadConfigIntoWorkingState(nextProf.values);
    setSelectedItemId(null);
    setSaveStatus('saved');
    setProfileStatusMessage(null);
  };

  const handleCreateProfile = (name: string, mode: 'defaults' | 'copy') => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    const uniqueName = makeUniqueProfileName(
      name,
      currentStore.profiles.map((p) => p.name)
    );
    const sourceValues =
      mode === 'copy' && active ? cloneConfig(active.values) : cloneConfig(DEFAULT_CALIBRATION);
    const newProfile = createProfile(uniqueName, sourceValues, false);

    const nextStore: ProfileStore = {
      ...currentStore,
      profiles: [...currentStore.profiles, newProfile],
      activeProfileId: newProfile.id,
    };
    commitStore(nextStore);
    sessionBaselineRef.current[newProfile.id] = cloneConfig(newProfile.values);
    setHistoryByProfile((prev) => ({
      ...prev,
      [newProfile.id]: {
        stack: [JSON.parse(JSON.stringify(newProfile.values.itemOffsets || {}))],
        index: 0,
      },
    }));
    loadConfigIntoWorkingState(newProfile.values);
    setSelectedItemId(null);
    showStatus('success', `Created profile "${newProfile.name}".`);
  };

  const handleDuplicateProfile = () => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    const copyName = makeUniqueProfileName(
      `${active.name} Copy`,
      currentStore.profiles.map((p) => p.name)
    );
    const duplicated = createProfile(copyName, active.values, false);
    const nextStore: ProfileStore = {
      ...currentStore,
      profiles: [...currentStore.profiles, duplicated],
      activeProfileId: duplicated.id,
    };
    commitStore(nextStore);
    sessionBaselineRef.current[duplicated.id] = cloneConfig(duplicated.values);
    setHistoryByProfile((prev) => ({
      ...prev,
      [duplicated.id]: {
        stack: [JSON.parse(JSON.stringify(duplicated.values.itemOffsets || {}))],
        index: 0,
      },
    }));
    loadConfigIntoWorkingState(duplicated.values);
    setSelectedItemId(null);
    showStatus('success', `Duplicated "${active.name}" as "${duplicated.name}".`);
  };

  const handleRenameProfile = (newName: string) => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    const otherNames = currentStore.profiles
      .filter((p) => p.id !== active.id)
      .map((p) => p.name);
    const finalName = makeUniqueProfileName(newName, otherNames);
    const now = new Date();
    const nextStore: ProfileStore = {
      ...currentStore,
      profiles: currentStore.profiles.map((p) =>
        p.id === active.id
          ? { ...p, name: finalName, modifiedAt: now.toISOString(), lastSavedTime: formatTimeNow(now) }
          : p
      ),
    };
    commitStore(nextStore);
    showStatus('success', `Renamed profile to "${finalName}".`);
  };

  const handleDeleteProfile = () => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    if (currentStore.profiles.length <= 1) return;

    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    const remaining = currentStore.profiles.filter((p) => p.id !== active.id);
    const nextActive = remaining[0];
    const nextDefaultId =
      currentStore.defaultProfileId === active.id ? null : currentStore.defaultProfileId;

    const nextStore: ProfileStore = {
      ...currentStore,
      profiles: remaining,
      activeProfileId: nextActive.id,
      defaultProfileId: nextDefaultId,
    };
    commitStore(nextStore);
    if (!sessionBaselineRef.current[nextActive.id]) {
      sessionBaselineRef.current[nextActive.id] = cloneConfig(nextActive.values);
    }
    loadConfigIntoWorkingState(nextActive.values);
    setSelectedItemId(null);
    showStatus('info', `Deleted profile "${active.name}". Switched to "${nextActive.name}".`);
  };

  const handleSetDefaultProfile = () => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    commitStore({
      ...currentStore,
      defaultProfileId: active.id,
    });
    showStatus('success', `"${active.name}" will now load automatically after login.`);
  };

  const handleToggleLockProfile = () => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    const nextLocked = !active.isLocked;
    commitStore({
      ...currentStore,
      profiles: currentStore.profiles.map((p) =>
        p.id === active.id ? { ...p, isLocked: nextLocked } : p
      ),
    });
    showStatus(
      nextLocked ? 'info' : 'success',
      nextLocked
        ? `Locked "${active.name}". Unlock to make changes.`
        : `Unlocked "${active.name}". Editing enabled.`
    );
  };

  const handleRevertToSaved = () => {
    if (isProfileLocked) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    pendingSaveRef.current = null;

    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    const baseline = cloneConfig(sessionBaselineRef.current[active.id] || active.values);
    const now = new Date();
    commitStore({
      ...currentStore,
      profiles: currentStore.profiles.map((p) =>
        p.id === active.id
          ? {
              ...p,
              values: baseline,
              modifiedAt: now.toISOString(),
              lastSavedTime: formatTimeNow(now),
              snapshots: appendSnapshot(p.snapshots, p.values, 'Before revert'),
            }
          : p
      ),
    });
    loadConfigIntoWorkingState(baseline);
    pushHistory(baseline.itemOffsets || {}, active.id);
    setSaveStatus('saved');
    showStatus('info', `Reverted "${active.name}" to its starting values.`);
  };

  const handleRestoreSnapshot = (snapshotId: string) => {
    if (isProfileLocked) return;
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    const snap = active.snapshots.find((s) => s.id === snapshotId);
    if (!snap) return;

    const restored = cloneConfig(snap.values);
    const now = new Date();
    commitStore({
      ...currentStore,
      profiles: currentStore.profiles.map((p) =>
        p.id === active.id
          ? {
              ...p,
              values: restored,
              modifiedAt: now.toISOString(),
              lastSavedTime: formatTimeNow(now),
              snapshots: appendSnapshot(p.snapshots, p.values, 'Before restore'),
            }
          : p
      ),
    });
    loadConfigIntoWorkingState(restored);
    pushHistory(restored.itemOffsets || {}, active.id);
    showStatus('success', `Restored "${active.name}" to version from ${snap.timeLabel}.`);
  };

  const handleCopyFromProfile = (sourceProfileId: string, scope: CopyScope) => {
    if (isProfileLocked) return;
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    const source = currentStore.profiles.find((p) => p.id === sourceProfileId);
    if (!active || !source) return;

    const merged = applyCopiedValues(active.values, source.values, scope);
    const now = new Date();
    commitStore({
      ...currentStore,
      profiles: currentStore.profiles.map((p) =>
        p.id === active.id
          ? {
              ...p,
              values: merged,
              modifiedAt: now.toISOString(),
              lastSavedTime: formatTimeNow(now),
              snapshots: appendSnapshot(p.snapshots, p.values, `Before copy from ${source.name}`),
            }
          : p
      ),
    });
    loadConfigIntoWorkingState(merged);
    pushHistory(merged.itemOffsets || {}, active.id);
    const scopeLabel =
      scope === 'all'
        ? 'all settings'
        : scope === 'positions'
        ? 'positions'
        : scope === 'fonts'
        ? 'font sizes'
        : 'global offsets';
    showStatus('success', `Copied ${scopeLabel} from "${source.name}" into "${active.name}".`);
  };

  const handleResetFactoryDefaults = () => {
    if (isProfileLocked) return;
    setShowResetConfirmModal(true);
  };

  const handleConfirmResetFactoryDefaults = () => {
    setShowResetConfirmModal(false);
    if (isProfileLocked) return;
    flushPendingSave();

    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;

    const defaults = cloneConfig(DEFAULT_CALIBRATION);
    const now = new Date();
    commitStore({
      ...currentStore,
      profiles: currentStore.profiles.map((p) =>
        p.id === active.id
          ? {
              ...p,
              values: defaults,
              modifiedAt: now.toISOString(),
              lastSavedTime: formatTimeNow(now),
              snapshots: appendSnapshot(p.snapshots, p.values, 'Before reset to original'),
            }
          : p
      ),
    });
    loadConfigIntoWorkingState(defaults);
    pushHistory({}, active.id);
    showStatus('info', `Reset "${active.name}" to original factory defaults.`);
  };

  const handleExportSingleProfile = () => {
    flushPendingSave();
    const currentStore = profileStoreRef.current;
    const active = currentStore.profiles.find((p) => p.id === currentStore.activeProfileId);
    if (!active) return;
    exportSingleProfile(active);
    showStatus('success', `Exported profile "${active.name}".`);
  };

  const handleExportAllProfiles = () => {
    flushPendingSave();
    exportAllProfiles(profileStoreRef.current);
    showStatus('success', `Exported all ${profileStoreRef.current.profiles.length} profiles.`);
  };

  // Sequential import processor (pauses on name conflicts to prompt Replace vs Name (2))
  const processImportQueue = useCallback(
    (
      candidates: ImportedProfileCandidate[],
      startIndex: number,
      importedCountSoFar = 0
    ) => {
      let idx = startIndex;
      let count = importedCountSoFar;
      let workingStore = profileStoreRef.current;
      let lastImportedId: string | null = null;

      while (idx < candidates.length) {
        const cand = candidates[idx];
        const existing = workingStore.profiles.find(
          (p) => p.name.trim().toLowerCase() === cand.name.trim().toLowerCase()
        );
        if (existing) {
          setImportQueue({
            candidates,
            index: idx,
            defaultNameHint: cand.isDefaultHint ? cand.name : null,
          });
          if (count > 0 && lastImportedId) {
            commitStore(workingStore);
          }
          return;
        }

        const newProf = createProfile(cand.name, cand.values, cand.isLocked);
        workingStore = {
          ...workingStore,
          profiles: [...workingStore.profiles, newProf],
          defaultProfileId: cand.isDefaultHint ? newProf.id : workingStore.defaultProfileId,
        };
        lastImportedId = newProf.id;
        count += 1;
        idx += 1;
      }

      if (count > 0) {
        commitStore(workingStore);
        if (lastImportedId) {
          const added = workingStore.profiles.find((p) => p.id === lastImportedId);
          if (added) {
            commitStore({ ...workingStore, activeProfileId: added.id });
            sessionBaselineRef.current[added.id] = cloneConfig(added.values);
            loadConfigIntoWorkingState(added.values);
          }
        }
        showStatus('success', `Imported ${count} profile${count === 1 ? '' : 's'}.`);
      }
      setImportQueue(null);
    },
    [commitStore, loadConfigIntoWorkingState, showStatus]
  );

  const handleImportCandidates = (candidates: ImportedProfileCandidate[]) => {
    flushPendingSave();
    processImportQueue(candidates, 0, 0);
  };

  const handleResolveImportConflict = (action: 'replace' | 'keep' | 'cancel') => {
    if (!importQueue) return;
    if (action === 'cancel') {
      setImportQueue(null);
      showStatus('info', 'Import canceled.');
      return;
    }

    const { candidates, index } = importQueue;
    const cand = candidates[index];
    const currentStore = profileStoreRef.current;
    const now = new Date();
    let updatedStore: ProfileStore;
    let targetId: string;

    if (action === 'replace') {
      const existing = currentStore.profiles.find(
        (p) => p.name.trim().toLowerCase() === cand.name.trim().toLowerCase()
      );
      if (existing) {
        targetId = existing.id;
        updatedStore = {
          ...currentStore,
          profiles: currentStore.profiles.map((p) =>
            p.id === existing.id
              ? {
                  ...p,
                  values: cloneConfig(cand.values),
                  isLocked: cand.isLocked,
                  modifiedAt: now.toISOString(),
                  lastSavedTime: formatTimeNow(now),
                  snapshots: appendSnapshot(p.snapshots, p.values, 'Before import replace'),
                }
              : p
          ),
          defaultProfileId: cand.isDefaultHint ? existing.id : currentStore.defaultProfileId,
        };
      } else {
        const created = createProfile(cand.name, cand.values, cand.isLocked);
        targetId = created.id;
        updatedStore = {
          ...currentStore,
          profiles: [...currentStore.profiles, created],
        };
      }
    } else {
      const uniqueName = makeUniqueProfileName(
        cand.name,
        currentStore.profiles.map((p) => p.name)
      );
      const created = createProfile(uniqueName, cand.values, cand.isLocked);
      targetId = created.id;
      updatedStore = {
        ...currentStore,
        profiles: [...currentStore.profiles, created],
        defaultProfileId: cand.isDefaultHint ? created.id : currentStore.defaultProfileId,
      };
    }

    updatedStore = { ...updatedStore, activeProfileId: targetId };
    commitStore(updatedStore);
    const activeAfter = updatedStore.profiles.find((p) => p.id === targetId);
    if (activeAfter) {
      sessionBaselineRef.current[targetId] = cloneConfig(activeAfter.values);
      loadConfigIntoWorkingState(activeAfter.values);
    }

    if (index + 1 < candidates.length) {
      setImportQueue(null);
      processImportQueue(candidates, index + 1, 1);
    } else {
      setImportQueue(null);
      showStatus(
        'success',
        action === 'replace'
          ? `Replaced profile "${cand.name}".`
          : `Imported profile as "${activeAfter?.name}".`
      );
    }
  };

  const handleLoadSample = () => {
    setFormData(SAMPLE_DATA);
  };

  const handleClearForm = () => {
    setFormData(INITIAL_FORM_DATA);
  };

  // Preview form data logic:
  // "While the Calibration tab is open and the entry form is empty, the preview should show the sample data so I can see the positions. Switching back to the entry form shows my real entries again."
  const isFormEmpty =
    !formData.customer.trim() &&
    !formData.product.trim() &&
    !formData.vehicle.trim() &&
    !formData.w1Cons.trim() &&
    !formData.w1Wt.trim() &&
    !formData.w2Cons.trim() &&
    !formData.w2Wt.trim();

  const isPreviewingSample = activeTab === 'calibration' && isFormEmpty;
  const previewData = isPreviewingSample ? SAMPLE_DATA : formData;

  const dynamicPageSize = pageOrientation === 'landscape' ? 'landscape' : 'portrait';

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans">
      {/* Dynamic @page sizing rule to strictly force landscape orientation */}
      <style>
        {`
          @page {
            size: ${dynamicPageSize};
            margin: 0mm !important;
          }
        `}
      </style>

      {/* Top Navigation Bar (Screen Only) */}
      <header className="screen-only bg-stone-900 border-b border-stone-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-400">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold font-mono text-white tracking-wide">
                EPSON LQ-310 WEIGHBRIDGE
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded">
                READY
              </span>
              {saveStatus === 'saving' && (
                <span className="px-2 py-0.5 text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded">
                  SAVING…
                </span>
              )}
              {isProfileLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono bg-red-950/70 text-red-300 border border-red-700/60 rounded">
                  <Lock className="w-2.5 h-2.5" />
                  <span>LOCKED</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-400 font-mono">
              21.5 x 14.0 cm Continuous Feed Dot-Matrix (10 CPI / Sub-mm Precision)
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleLoadSample}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 active:bg-stone-600 text-stone-200 text-xs font-mono rounded-lg border border-stone-700 cursor-pointer transition"
            title="Load reference test bill: AMARAKOON, 43-4650, 6340 kg / 2890 kg"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Load Sample Data</span>
          </button>

          <button
            type="button"
            onClick={handlePrintTestSheet}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-mono rounded-lg cursor-pointer transition font-medium"
            title="Prints 1cm ruler tick marks and (0,0) origin cross for window light alignment"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Test Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => {
              flushPendingSave();
              onLogout();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 hover:bg-red-950/60 border border-stone-800 hover:border-red-800/80 text-stone-400 hover:text-red-300 text-xs font-mono rounded-lg cursor-pointer transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main Workspace: True Two-Column Desktop Layout (Controls Left, Sticky Preview Right) */}
      <main className="flex-1 px-4 py-4 lg:px-6 lg:py-4 grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-[1850px] mx-auto w-full items-start">
        {/* LEFT COLUMN: Controls Panel (Entry Form OR Calibration Tools). Scrolls independently */}
        <div className="screen-only lg:col-span-5 xl:col-span-5 2xl:col-span-5 flex flex-col space-y-4 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto pr-1 sm:pr-2">
          {/* Tab Switcher: Always at the very top of the control column */}
          <div className="flex bg-stone-900 p-1 rounded-xl border border-stone-800 sticky top-0 z-30 shadow-md">
            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-mono font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'form'
                  ? 'bg-amber-500 text-stone-950 shadow-md'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Weighbridge Entry Form</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('calibration')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-mono font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'calibration'
                  ? 'bg-amber-500 text-stone-950 shadow-md'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Calibration Tools</span>
              {saveStatus === 'saving' && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>
          </div>

          {/* TAB 1: Operator Entry Form */}
          {activeTab === 'form' ? (
            <div className="space-y-4">
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-xl space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-stone-800">
                  <h2 className="text-sm font-bold font-mono text-stone-200 uppercase tracking-wider flex items-center gap-2">
                    <span>BILL DATA ENTRY</span>
                  </h2>
                  <button
                    type="button"
                    onClick={handleClearForm}
                    className="text-[11px] text-stone-400 hover:text-stone-200 font-mono flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                </div>

                {/* Customer, Product & Vehicle */}
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-mono text-stone-400 mb-1">
                      CUSTOMER NAME (CUST,NAME)
                    </label>
                    <input
                      type="text"
                      value={formData.customer}
                      onChange={(e) => updateField('customer', e.target.value)}
                      placeholder="e.g. AMARAKOON"
                      className="w-full px-3 py-2 bg-stone-800 border border-stone-700 rounded-lg text-sm text-white font-mono uppercase focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-stone-400 mb-1">
                        PRODUCT
                      </label>
                      <input
                        type="text"
                        value={formData.product}
                        onChange={(e) => updateField('product', e.target.value)}
                        placeholder="e.g. N/D"
                        className="w-full px-3 py-2 bg-stone-800 border border-stone-700 rounded-lg text-sm text-white font-mono uppercase focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-mono text-stone-400 mb-1">
                        VEHICLE NUMBER
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                          <Truck className="w-3.5 h-3.5" />
                        </div>
                        <input
                          type="text"
                          value={formData.vehicle}
                          onChange={(e) => updateField('vehicle', e.target.value)}
                          placeholder="e.g. 43-4650"
                          className="w-full pl-9 pr-3 py-2 bg-stone-800 border border-stone-700 rounded-lg text-sm text-white font-mono uppercase focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Vehicle Echo Checkbox */}
                  <div className="pt-1">
                    <label className="flex items-center gap-2.5 p-2 rounded-lg bg-stone-850 border border-stone-800 hover:bg-stone-800/80 cursor-pointer text-xs font-mono text-stone-300">
                      <input
                        type="checkbox"
                        checked={formData.echoVehicle}
                        onChange={(e) => updateField('echoVehicle', e.target.checked)}
                        className="rounded border-stone-600 text-amber-500 focus:ring-amber-500 bg-stone-900 w-4 h-4 cursor-pointer"
                      />
                      <span>Print vehicle number on the extra top line</span>
                    </label>
                  </div>
                </div>

                {/* 1st Weight Block */}
                <div className="bg-stone-850 p-4 rounded-xl border border-stone-800 space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-400">
                    <span className="flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5" />
                      <span>1ST WEIGHT (GROSS / INITIAL)</span>
                    </span>
                    <span className="text-[10px] text-stone-400 font-normal">Y: 5.35-7.45 cm</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-mono text-stone-400 mb-1">DATE</label>
                      <input
                        type="date"
                        value={formData.w1Date}
                        onChange={(e) => updateField('w1Date', e.target.value)}
                        className="w-full px-2 py-1.5 bg-stone-900 border border-stone-700 rounded text-xs text-stone-200 font-mono focus:outline-none focus:border-amber-500"
                      />
                      <div className="text-[9px] text-stone-500 font-mono mt-0.5">
                        {formatDateDDMMYY(formData.w1Date) || 'DD-MM-YY'}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-stone-400 mb-1">TIME</label>
                      <input
                        type="time"
                        value={formData.w1Time}
                        onChange={(e) => updateField('w1Time', e.target.value)}
                        className="w-full px-2 py-1.5 bg-stone-900 border border-stone-700 rounded text-xs text-stone-200 font-mono focus:outline-none focus:border-amber-500"
                      />
                      <div className="text-[9px] text-stone-500 font-mono mt-0.5">
                        {formatTime12Hour(formData.w1Time) || '12:00 PM'}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-stone-400 mb-1">
                        CONSEC NUM
                      </label>
                      <input
                        type="text"
                        value={formData.w1Cons}
                        onChange={(e) => updateField('w1Cons', e.target.value)}
                        placeholder="074225"
                        className="w-full px-2 py-1.5 bg-stone-900 border border-stone-700 rounded text-xs text-stone-200 font-mono uppercase focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-amber-300 font-bold mb-1">
                        WEIGHT (KG)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={formData.w1Wt}
                        onChange={(e) => updateField('w1Wt', e.target.value)}
                        placeholder="6340"
                        className="w-full px-2 py-1.5 bg-stone-900 border border-amber-600/50 rounded text-xs text-amber-300 font-mono font-bold focus:outline-none focus:border-amber-400 text-right"
                      />
                      <div className="text-[9px] text-amber-500/80 font-mono mt-0.5 text-right">
                        {formatWeight(formData.w1Wt) || '0 kg'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2nd Weight Block */}
                <div className="bg-stone-850 p-4 rounded-xl border border-stone-800 space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-cyan-400">
                    <span className="flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5" />
                      <span>2ND WEIGHT (TARE / FINAL)</span>
                    </span>
                    <span className="text-[10px] text-stone-400 font-normal">Y: 7.95-9.35 cm</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-mono text-stone-400 mb-1">DATE</label>
                      <input
                        type="date"
                        value={formData.w2Date}
                        onChange={(e) => updateField('w2Date', e.target.value)}
                        className="w-full px-2 py-1.5 bg-stone-900 border border-stone-700 rounded text-xs text-stone-200 font-mono focus:outline-none focus:border-cyan-500"
                      />
                      <div className="text-[9px] text-stone-500 font-mono mt-0.5">
                        {formatDateDDMMYY(formData.w2Date) || 'DD-MM-YY'}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-stone-400 mb-1">TIME</label>
                      <input
                        type="time"
                        value={formData.w2Time}
                        onChange={(e) => updateField('w2Time', e.target.value)}
                        className="w-full px-2 py-1.5 bg-stone-900 border border-stone-700 rounded text-xs text-stone-200 font-mono focus:outline-none focus:border-cyan-500"
                      />
                      <div className="text-[9px] text-stone-500 font-mono mt-0.5">
                        {formatTime12Hour(formData.w2Time) || '12:00 PM'}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-stone-400 mb-1">
                        CONSEC NUM
                      </label>
                      <input
                        type="text"
                        value={formData.w2Cons}
                        onChange={(e) => updateField('w2Cons', e.target.value)}
                        placeholder="074227"
                        className="w-full px-2 py-1.5 bg-stone-900 border border-stone-700 rounded text-xs text-stone-200 font-mono uppercase focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-cyan-300 font-bold mb-1">
                        WEIGHT (KG)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={formData.w2Wt}
                        onChange={(e) => updateField('w2Wt', e.target.value)}
                        placeholder="2890"
                        className="w-full px-2 py-1.5 bg-stone-900 border border-cyan-600/50 rounded text-xs text-cyan-300 font-mono font-bold focus:outline-none focus:border-cyan-400 text-right"
                      />
                      <div className="text-[9px] text-cyan-500/80 font-mono mt-0.5 text-right">
                        {formatWeight(formData.w2Wt) || '0 kg'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Net Weight Display & Status */}
                <div className="p-4 rounded-xl border bg-stone-950/80 border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-stone-400">
                      CALCULATED NET WEIGHT (1ST - 2ND)
                    </span>
                    <span className="text-[10px] font-mono text-stone-500">Auto-calculated</span>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-mono font-extrabold text-white">
                      {netWeight !== null && !isNetNegative ? (
                        <span className="text-emerald-400">{Math.round(netWeight)} kg</span>
                      ) : (
                        <span className="text-stone-600">-- kg</span>
                      )}
                    </span>
                    {netWeight !== null && !isNetNegative && (
                      <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded">
                        VALID
                      </span>
                    )}
                  </div>

                  {/* Validation Warnings */}
                  {(!hasW1 || !hasW2) && (
                    <div className="flex items-center gap-2 text-xs font-mono text-amber-400/90 pt-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Enter both 1st Weight and 2nd Weight to calculate Net Weight.</span>
                    </div>
                  )}

                  {isNetNegative && (
                    <div className="flex items-center gap-2 text-xs font-mono text-red-400 pt-1 bg-red-950/50 p-2 rounded border border-red-800/60">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>
                        WARNING: Net Weight is negative ({Math.round(netWeight!)} kg). 1st Weight
                        must be greater than or equal to 2nd Weight.
                      </span>
                    </div>
                  )}
                </div>

                {/* Compact Profile Selector + Print Action Button */}
                <div className="pt-2 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-950/80 border border-stone-800 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono text-stone-400 uppercase shrink-0">
                        Profile:
                      </span>
                      <select
                        aria-label="Select calibration profile for printing"
                        value={activeProfile.id}
                        onChange={(e) => handleSelectProfile(e.target.value)}
                        className="px-2 py-1 bg-stone-900 border border-stone-700 rounded text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500 cursor-pointer max-w-[200px]"
                      >
                        {profileStore.profiles.map((p) => (
                          <option key={p.id} value={p.id} className="bg-stone-900 text-stone-100">
                            {p.name}
                            {p.id === profileStore.defaultProfileId ? ' ★' : ''}
                            {p.isLocked ? ' 🔒' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] font-mono">
                      {isActiveDefault ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                          <span>Default</span>
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
                          Non-default
                        </span>
                      )}
                      {isProfileLocked && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-950/60 text-red-300 border border-red-700/50">
                          <Lock className="w-2.5 h-2.5" />
                          <span>Locked</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handlePrintBill}
                    disabled={!isFormComplete}
                    className={`w-full py-3.5 px-4 rounded-xl font-mono font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-xl transition-all ${
                      isFormComplete
                        ? 'bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 shadow-amber-500/20 cursor-pointer'
                        : 'bg-stone-800 text-stone-500 border border-stone-700/60 cursor-not-allowed opacity-60'
                    }`}
                  >
                    <Printer className="w-5 h-5" />
                    <span>PRINT WEIGHBRIDGE BILL</span>
                  </button>

                  {!isFormComplete && (
                    <p className="text-[11px] text-stone-500 font-mono text-center">
                      {isNetNegative
                        ? 'Print disabled: Net Weight cannot be negative.'
                        : 'Print disabled: Fill Customer, Product, Vehicle, and all 1st & 2nd Weight fields.'}
                    </p>
                  )}
                </div>
              </div>

              {/* Collapsible Print Instructions (compact, stays out of the way) */}
              <PrintInstructionsCard
                pageOrientation={pageOrientation}
                onToggleOrientation={() => {
                  if (isProfileLocked) return;
                  setPageOrientation((p) => (p === 'landscape' ? 'portrait' : 'landscape'));
                }}
                defaultExpanded={false}
              />
            </div>
          ) : (
            /* TAB 2: Calibration Tools */
            <div className="space-y-4">
              <CalibrationPanel
                globalOffsetX={globalOffsetX}
                setGlobalOffsetX={setGlobalOffsetX}
                globalOffsetY={globalOffsetY}
                setGlobalOffsetY={setGlobalOffsetY}
                originXOffsetCm={originXOffsetCm}
                setOriginXOffsetCm={setOriginXOffsetCm}
                itemOffsets={itemOffsets}
                setItemOffsets={setItemOffsets}
                normalFontSizePt={normalFontSizePt}
                setNormalFontSizePt={setNormalFontSizePt}
                titleFontSizePt={titleFontSizePt}
                setTitleFontSizePt={setTitleFontSizePt}
                netFontSizePt={netFontSizePt}
                setNetFontSizePt={setNetFontSizePt}
                fontScalePercent={fontScalePercent}
                setFontScalePercent={setFontScalePercent}
                spacingMode={spacingMode}
                setSpacingMode={setSpacingMode}
                showGrid={showGrid}
                setShowGrid={setShowGrid}
                showTestMarks={showTestMarks}
                setShowTestMarks={setShowTestMarks}
                pageOrientation={pageOrientation}
                setPageOrientation={setPageOrientation}
                lockedItemIds={lockedItemIds}
                onToggleLockItem={handleToggleLockItem}
                snapToHalfMm={snapToHalfMm}
                setSnapToHalfMm={setSnapToHalfMm}
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onResetSingleItem={handleResetSingleItem}
                onUpdateItemOffset={handleUpdateItemOffset}
                onPrintTestSheet={handlePrintTestSheet}
                onResetFactoryDefaults={handleResetFactoryDefaults}
                onRevertToSaved={handleRevertToSaved}
                canRevert={canRevert}
                selectedItemId={selectedItemId}
                setSelectedItemId={setSelectedItemId}
                measuredCm={screenCal.measuredCm}
                screenScale={screenCal.screenScale}
                onChangeMeasuredCm={handleChangeMeasuredCm}
                onResetScreenCalibration={handleResetScreenCalibration}
                profiles={profileStore.profiles}
                activeProfile={activeProfile}
                defaultProfileId={profileStore.defaultProfileId}
                saveStatus={saveStatus}
                profileStatusMessage={profileStatusMessage}
                onDismissProfileStatusMessage={() => setProfileStatusMessage(null)}
                onShowProfileStatusMessage={showStatus}
                onSelectProfile={handleSelectProfile}
                onCreateProfile={handleCreateProfile}
                onDuplicateProfile={handleDuplicateProfile}
                onRenameProfile={handleRenameProfile}
                onDeleteProfile={handleDeleteProfile}
                onSetDefaultProfile={handleSetDefaultProfile}
                onToggleLockProfile={handleToggleLockProfile}
                onRestoreSnapshot={handleRestoreSnapshot}
                onCopyFromProfile={handleCopyFromProfile}
                onExportSingleProfile={handleExportSingleProfile}
                onExportAllProfiles={handleExportAllProfiles}
                onImportCandidates={handleImportCandidates}
              />

              {/* Collapsible Print Instructions Card below calibration */}
              <PrintInstructionsCard
                pageOrientation={pageOrientation}
                onToggleOrientation={() => {
                  if (isProfileLocked) return;
                  setPageOrientation((p) => (p === 'landscape' ? 'portrait' : 'landscape'));
                }}
                defaultExpanded={false}
              />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Bill Preview (Sticky on desktop, scrollable 60vh panel above controls on small screens) */}
        <div className="order-first lg:order-last lg:col-span-7 xl:col-span-7 2xl:col-span-7 lg:sticky lg:top-[4.5rem] z-10 lg:z-auto flex flex-col space-y-2 lg:space-y-2.5 min-w-0">
          {/* Browser Zoom Warning (screen-only) */}
          {isBrowserZoomed && (
            <div className="screen-only flex items-center gap-2 bg-amber-500/15 border border-amber-400/50 text-amber-200 rounded-xl px-3.5 py-2 text-xs font-mono shadow-md">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Browser zoom is not 100%, the preview size may be off. Press Ctrl+0.</span>
            </div>
          )}

          {/* Preview Controls Bar */}
          <div className="screen-only bg-stone-900 border border-stone-800 rounded-xl px-3.5 py-2.5 flex flex-col gap-2 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-stone-300">
                <span className="font-bold text-amber-400">LIVE PREVIEW</span>
                <span className="text-stone-600">|</span>
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-800 border border-stone-700 text-[10px] text-amber-300 font-bold"
                  title="Currently loaded calibration profile"
                >
                  {isProfileLocked && <Lock className="w-2.5 h-2.5 text-red-400" />}
                  <span>Profile: {activeProfile.name}</span>
                </span>
                <span className="text-[11px] text-stone-400">
                  21.5 × 14.0 cm ({pageOrientation})
                </span>
                {/* Required Actual Size / Zoom status badge */}
                {Math.abs(previewZoom - 1.0) < 0.001 ? (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded font-bold">
                    Actual size: 1 cm = 1 cm
                  </span>
                ) : (
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded font-bold">
                    Zoom {Math.round(previewZoom * 100)}% (view only)
                  </span>
                )}
                {Math.abs(screenCal.screenScale - 1) > 0.002 && (
                  <span
                    className="text-[10px] bg-cyan-500/15 text-cyan-300 border border-cyan-500/35 px-2 py-0.5 rounded font-mono"
                    title="Applied to on-screen preview only — never printed"
                  >
                    Screen cal: {screenCal.screenScale.toFixed(3)}×
                  </span>
                )}
                {isPreviewingSample && (
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-bold">
                    Showing Sample Data (Form is empty)
                  </span>
                )}
              </div>
            </div>

            {/* View-Only Zoom Presets & Actual Size (1:1) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((level) => {
                const isActive = Math.abs(previewZoom - level) < 0.001;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => updatePreviewZoom(level)}
                    className={`px-2.5 py-1 rounded border text-[11px] font-mono cursor-pointer transition ${
                      isActive
                        ? 'bg-amber-500 text-stone-950 border-amber-400 font-bold shadow-sm'
                        : 'bg-stone-800 hover:bg-stone-700 text-stone-300 border-stone-700'
                    }`}
                    title={
                      level === 1.0
                        ? 'Actual Size 100% (view only)'
                        : `Zoom ${Math.round(level * 100)}% (view only)`
                    }
                  >
                    {Math.round(level * 100)}%
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => updatePreviewZoom(1.0)}
                className={`px-2.5 py-1 rounded border text-[11px] font-mono cursor-pointer transition ml-1 ${
                  Math.abs(previewZoom - 1.0) < 0.001
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                    : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-600'
                }`}
                title="Reset view zoom to true 1:1 physical size (100%)"
              >
                Actual Size (1:1)
              </button>

              {Math.abs(lastRememberedZoom - 1.0) >= 0.001 &&
                Math.abs(previewZoom - lastRememberedZoom) >= 0.001 && (
                  <button
                    type="button"
                    onClick={() => updatePreviewZoom(lastRememberedZoom)}
                    className="px-2 py-1 rounded border border-stone-700 bg-stone-950 hover:bg-stone-800 text-stone-400 hover:text-stone-200 text-[10px] font-mono cursor-pointer transition"
                    title="Restore your last used zoom level (view only)"
                  >
                    Last: {Math.round(lastRememberedZoom * 100)}%
                  </button>
                )}
            </div>
          </div>

          {/* Interactive Preview Scroll Container — fixed physical sheet, never shrunk, scrollbars in both directions */}
          <div className="preview-scroll-container bg-stone-900 border border-stone-800 rounded-xl overflow-auto shadow-2xl h-[60vh] lg:h-[calc(100vh-11.5rem)] w-full min-w-0 flex">
            <div className="p-10 m-auto shrink-0" style={{ flex: 'none' }}>
              {/* Layout spacer sized to exact scaled paper dimensions so scrollbars match visual sheet */}
              <div
                className="preview-spacer relative"
                style={{
                  flex: 'none',
                  width: `calc(21.5cm * ${previewZoom * screenCal.screenScale})`,
                  height: `calc(14cm * ${previewZoom * screenCal.screenScale})`,
                  minWidth: `calc(21.5cm * ${previewZoom * screenCal.screenScale})`,
                  minHeight: `calc(14cm * ${previewZoom * screenCal.screenScale})`,
                }}
              >
                {/* Transform wrapper anchored top-left; resets to transform: none in @media print */}
                <div
                  className="preview-scale-wrapper origin-top-left"
                  style={{
                    width: '21.5cm',
                    height: '14cm',
                    minWidth: '21.5cm',
                    minHeight: '14cm',
                    flex: 'none',
                    transform: `scale(${previewZoom * screenCal.screenScale})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {/* Fixed-size paper sheet: ALWAYS 21.5cm x 14cm physical units, never squeezed */}
                  <div
                    className="preview-sheet relative bg-white text-black shadow-2xl border border-stone-300 select-none"
                    style={{
                      width: '21.5cm',
                      height: '14cm',
                      minWidth: '21.5cm',
                      minHeight: '14cm',
                      flex: 'none',
                      boxShadow: '0 20px 45px rgba(0,0,0,0.6)',
                    }}
                  >
                    {/* Sprocket hole visual guide on left & right (Screen-only aesthetic) */}
                    <div className="screen-only absolute -left-6 top-0 bottom-0 w-6 flex flex-col justify-around items-center opacity-40 pointer-events-none">
                      {Array.from({ length: 11 }, (_, i) => (
                        <div
                          key={`lh-${i}`}
                          className="w-2.5 h-2.5 rounded-full border border-stone-500 bg-stone-300"
                        />
                      ))}
                    </div>
                    <div className="screen-only absolute -right-6 top-0 bottom-0 w-6 flex flex-col justify-around items-center opacity-40 pointer-events-none">
                      {Array.from({ length: 11 }, (_, i) => (
                        <div
                          key={`rh-${i}`}
                          className="w-2.5 h-2.5 rounded-full border border-stone-500 bg-stone-300"
                        />
                      ))}
                    </div>

                    {/* Perforation guide lines */}
                    <div className="screen-only absolute -top-4 left-0 right-0 h-3 flex items-center justify-center text-[9px] font-mono text-stone-500">
                      --- Top Perforation Line (21.5 cm) ---
                    </div>
                    <div className="screen-only absolute -bottom-4 left-0 right-0 h-3 flex items-center justify-center text-[9px] font-mono text-stone-500">
                      --- Bottom Perforation Line (14.0 cm) ---
                    </div>

                    {/* The actual #bill DOM element that gets printed (uses active working values instantly) */}
                    <BillView
                      formData={previewData}
                      globalOffsetX={globalOffsetX}
                      globalOffsetY={globalOffsetY}
                      originXOffsetCm={originXOffsetCm}
                      itemOffsets={itemOffsets}
                      normalFontSizePt={normalFontSizePt}
                      titleFontSizePt={titleFontSizePt}
                      netFontSizePt={netFontSizePt}
                      fontScalePercent={fontScalePercent}
                      spacingMode={spacingMode}
                      showGrid={showGrid}
                      showTestMarks={showTestMarks}
                      selectedItemId={selectedItemId}
                      onSelectItem={(id) => {
                        setSelectedItemId(id);
                      }}
                      onUpdateItemOffset={handleUpdateItemOffset}
                      onDragEnd={handleDragEnd}
                      onResetItem={handleResetSingleItem}
                      onToggleLockItem={handleToggleLockItem}
                      lockedItemIds={lockedItemIds}
                      snapToHalfMm={snapToHalfMm}
                      previewZoom={previewZoom}
                      screenScale={screenCal.screenScale}
                      isProfileLocked={isProfileLocked}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Inspector bar */}
          {selectedItemId && (
            <div className="screen-only bg-stone-900 border border-amber-500/40 rounded-lg p-2.5 text-xs font-mono flex items-center justify-between text-stone-300 shadow-md">
              <div className="flex items-center gap-2">
                <span className="text-amber-400 font-bold">Highlighted Element:</span>
                <span className="text-white font-bold">{selectedItemId}</span>
                <span className="text-stone-400">
                  [dx: {itemOffsets[selectedItemId]?.dx || 0} mm, dy:{' '}
                  {itemOffsets[selectedItemId]?.dy || 0} mm]
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItemId(null)}
                className="text-stone-400 hover:text-white underline decoration-dotted cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Modal: Non-default profile print confirmation */}
      {showNonDefaultPrintModal && (
        <div className="screen-only fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-amber-500/60 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4 font-mono">
            <div className="flex items-center gap-2 text-amber-400 border-b border-stone-800 pb-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-bold">Printing with Non-Default Profile</h3>
            </div>
            <p className="text-xs text-stone-200 leading-relaxed">
              Printing with profile: <strong className="text-amber-300">{activeProfile.name}</strong>
            </p>
            <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontAskAgainChecked}
                onChange={(e) => setDontAskAgainChecked(e.target.checked)}
                className="rounded border-stone-600 text-amber-500 focus:ring-amber-500 bg-stone-950 w-4 h-4"
              />
              <span>Don&apos;t ask again this session</span>
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNonDefaultPrintModal(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmNonDefaultPrint}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
              >
                Print Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Import Name Conflict Resolution */}
      {importQueue && importQueue.candidates[importQueue.index] && (
        <ImportConflictModal
          candidateName={importQueue.candidates[importQueue.index].name}
          suggestedNewName={makeUniqueProfileName(
            importQueue.candidates[importQueue.index].name,
            profileStore.profiles.map((p) => p.name)
          )}
          remainingCount={importQueue.candidates.length - importQueue.index}
          onReplace={() => handleResolveImportConflict('replace')}
          onKeepBoth={() => handleResolveImportConflict('keep')}
          onCancelAll={() => handleResolveImportConflict('cancel')}
        />
      )}

      {/* Modal: Reset Active Profile Confirmation */}
      {showResetConfirmModal && (
        <ResetProfileConfirmModal
          profileName={activeProfile.name}
          onConfirm={handleConfirmResetFactoryDefaults}
          onCancel={() => setShowResetConfirmModal(false)}
        />
      )}
    </div>
  );
};

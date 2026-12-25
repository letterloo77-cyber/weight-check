import React, { useState, useEffect } from 'react';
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
  Info,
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
import { PrintInstructionsCard } from './PrintInstructionsCard';
import {
  CalibrationConfig,
  DEFAULT_CALIBRATION,
  loadSavedCalibration,
  saveCalibrationToStorage,
  areConfigsEqual,
} from '../calibrationStorage';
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

  // Load saved calibration settings from localStorage (loaded automatically on startup)
  const [savedConfig, setSavedConfig] = useState<CalibrationConfig>(() => {
    return loadSavedCalibration().config;
  });
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() => {
    return loadSavedCalibration().savedAt;
  });

  // Active working calibration state (updates preview instantly as user types or clicks)
  const [globalOffsetX, setGlobalOffsetX] = useState<number>(savedConfig.globalOffsetX);
  const [globalOffsetY, setGlobalOffsetY] = useState<number>(savedConfig.globalOffsetY);
  const [originXOffsetCm, setOriginXOffsetCm] = useState<number>(savedConfig.originXOffsetCm);
  const [itemOffsets, setItemOffsets] = useState<ItemOffsets>(savedConfig.itemOffsets);
  const [normalFontSizePt, setNormalFontSizePt] = useState<number>(
    savedConfig.normalFontSizePt ?? DEFAULT_CALIBRATION.normalFontSizePt
  );
  const [titleFontSizePt, setTitleFontSizePt] = useState<number>(
    savedConfig.titleFontSizePt ?? DEFAULT_CALIBRATION.titleFontSizePt
  );
  const [netFontSizePt, setNetFontSizePt] = useState<number>(
    savedConfig.netFontSizePt ?? DEFAULT_CALIBRATION.netFontSizePt
  );
  const [fontScalePercent, setFontScalePercent] = useState<number>(
    savedConfig.fontScalePercent ?? DEFAULT_CALIBRATION.fontScalePercent
  );
  const [spacingMode, setSpacingMode] = useState<'lock' | 'scale'>(
    savedConfig.spacingMode ?? DEFAULT_CALIBRATION.spacingMode
  );
  const [showGrid, setShowGrid] = useState<boolean>(savedConfig.showGrid);
  const [showTestMarks, setShowTestMarks] = useState<boolean>(savedConfig.showTestMarks);
  const [pageOrientation, setPageOrientation] = useState<'landscape' | 'portrait'>(
    savedConfig.pageOrientation
  );

  const [lockedItemIds, setLockedItemIds] = useState<Record<string, boolean>>(() => {
    return savedConfig.lockedItemIds || {};
  });
  const [snapToHalfMm, setSnapToHalfMm] = useState<boolean>(() => {
    return savedConfig.snapToHalfMm || false;
  });

  // History stack for Undo / Redo (at least 50 steps, up to 100 steps)
  const [history, setHistory] = useState<ItemOffsets[]>([
    JSON.parse(JSON.stringify(savedConfig.itemOffsets || {})),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const pushHistory = (newOffsets: ItemOffsets) => {
    setHistory((prev) => {
      const next = prev.slice(0, historyIndex + 1);
      next.push(JSON.parse(JSON.stringify(newOffsets)));
      if (next.length > 100) next.shift();
      return next;
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 99));
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      const target = history[prevIdx];
      setHistoryIndex(prevIdx);
      setItemOffsets(JSON.parse(JSON.stringify(target)));
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      const target = history[nextIdx];
      setHistoryIndex(nextIdx);
      setItemOffsets(JSON.parse(JSON.stringify(target)));
    }
  };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  // Partial offset updater for live moving and resizing
  const handleUpdateItemOffset = (
    itemId: string,
    patch: Partial<{ dx: number; dy: number; dpt: number }>
  ) => {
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
    pushHistory(itemOffsets);
  };

  const handleResetSingleItem = (itemId: string) => {
    const nextOffsets = { ...itemOffsets };
    delete nextOffsets[itemId];
    setItemOffsets(nextOffsets);
    pushHistory(nextOffsets);
  };

  const handleToggleLockItem = (itemId: string) => {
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

  // Determine if active configuration has unsaved changes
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

  const isDirty = !areConfigsEqual(currentConfig, savedConfig);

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
        if (lockedItemIds[selectedItemId]) return;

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
        if (lockedItemIds[selectedItemId]) return;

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
  }, [selectedItemId, itemOffsets, lockedItemIds, historyIndex, history]);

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

  // Print Bill handler (uses currently active calibration values)
  const handlePrintBill = () => {
    if (!isFormComplete) return;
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

  // Print Test Sheet handler
  const handlePrintTestSheet = () => {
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

  // Calibration Actions
  const handleSaveCalibration = () => {
    const time = saveCalibrationToStorage(currentConfig);
    setSavedConfig({ ...currentConfig });
    setLastSavedAt(time);
  };

  const handleRevertToSaved = () => {
    setGlobalOffsetX(savedConfig.globalOffsetX);
    setGlobalOffsetY(savedConfig.globalOffsetY);
    setOriginXOffsetCm(savedConfig.originXOffsetCm);
    setItemOffsets({ ...savedConfig.itemOffsets });
    setNormalFontSizePt(savedConfig.normalFontSizePt ?? 12);
    setTitleFontSizePt(savedConfig.titleFontSizePt ?? 20);
    setNetFontSizePt(savedConfig.netFontSizePt ?? 15);
    setFontScalePercent(savedConfig.fontScalePercent ?? 100);
    setSpacingMode(savedConfig.spacingMode ?? 'lock');
    setShowGrid(savedConfig.showGrid);
    setShowTestMarks(savedConfig.showTestMarks);
    setPageOrientation(savedConfig.pageOrientation);
    setLockedItemIds({ ...(savedConfig.lockedItemIds || {}) });
    setSnapToHalfMm(savedConfig.snapToHalfMm || false);
    pushHistory(savedConfig.itemOffsets || {});
  };

  const handleResetFactoryDefaults = () => {
    if (
      window.confirm(
        'Reset ALL items, offsets, and font settings to original factory defaults?\n\nThis will zero all hardware offsets, restore default font sizes (12 / 20 / 15 pt), scale (100%), unlock items, and clear all per-item movements.'
      )
    ) {
      setGlobalOffsetX(DEFAULT_CALIBRATION.globalOffsetX);
      setGlobalOffsetY(DEFAULT_CALIBRATION.globalOffsetY);
      setOriginXOffsetCm(DEFAULT_CALIBRATION.originXOffsetCm);
      setItemOffsets({});
      setNormalFontSizePt(DEFAULT_CALIBRATION.normalFontSizePt);
      setTitleFontSizePt(DEFAULT_CALIBRATION.titleFontSizePt);
      setNetFontSizePt(DEFAULT_CALIBRATION.netFontSizePt);
      setFontScalePercent(DEFAULT_CALIBRATION.fontScalePercent);
      setSpacingMode(DEFAULT_CALIBRATION.spacingMode);
      setShowGrid(DEFAULT_CALIBRATION.showGrid);
      setShowTestMarks(DEFAULT_CALIBRATION.showTestMarks);
      setPageOrientation(DEFAULT_CALIBRATION.pageOrientation);
      setLockedItemIds({});
      setSnapToHalfMm(false);
      pushHistory({});
    }
  };

  const handleExportSettings = () => {
    const exportData = {
      ...currentConfig,
      exportedAt: new Date().toISOString(),
      version: '2.0',
      printer: 'EPSON LQ-310',
    };
    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `epson-lq310-calibration-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportSettings = (imported: Partial<CalibrationConfig>) => {
    if (typeof imported.globalOffsetX === 'number') setGlobalOffsetX(imported.globalOffsetX);
    if (typeof imported.globalOffsetY === 'number') setGlobalOffsetY(imported.globalOffsetY);
    if (typeof imported.originXOffsetCm === 'number') setOriginXOffsetCm(imported.originXOffsetCm);
    if (imported.itemOffsets && typeof imported.itemOffsets === 'object') {
      setItemOffsets(imported.itemOffsets);
      pushHistory(imported.itemOffsets);
    }
    if (typeof imported.normalFontSizePt === 'number') setNormalFontSizePt(imported.normalFontSizePt);
    if (typeof imported.titleFontSizePt === 'number') setTitleFontSizePt(imported.titleFontSizePt);
    if (typeof imported.netFontSizePt === 'number') setNetFontSizePt(imported.netFontSizePt);
    if (typeof imported.fontScalePercent === 'number') setFontScalePercent(imported.fontScalePercent);
    if (imported.spacingMode === 'lock' || imported.spacingMode === 'scale') {
      setSpacingMode(imported.spacingMode);
    }
    if (typeof imported.showGrid === 'boolean') setShowGrid(imported.showGrid);
    if (typeof imported.showTestMarks === 'boolean') setShowTestMarks(imported.showTestMarks);
    if (imported.pageOrientation === 'landscape' || imported.pageOrientation === 'portrait') {
      setPageOrientation(imported.pageOrientation);
    }
    if (imported.lockedItemIds && typeof imported.lockedItemIds === 'object') {
      setLockedItemIds(imported.lockedItemIds);
    }
    if (typeof imported.snapToHalfMm === 'boolean') {
      setSnapToHalfMm(imported.snapToHalfMm);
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
              {isDirty && (
                <span className="px-2 py-0.5 text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded">
                  UNSAVED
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
            onClick={onLogout}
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
              {isDirty && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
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

                {/* Print Action Button */}
                <div className="pt-2">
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
                    <p className="text-[11px] text-stone-500 font-mono text-center mt-2">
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
                onToggleOrientation={() =>
                  setPageOrientation((p) => (p === 'landscape' ? 'portrait' : 'landscape'))
                }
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
                onSaveCalibration={handleSaveCalibration}
                onRevertToSaved={handleRevertToSaved}
                onExportSettings={handleExportSettings}
                onImportSettings={handleImportSettings}
                isDirty={isDirty}
                lastSavedAt={lastSavedAt}
                selectedItemId={selectedItemId}
                setSelectedItemId={setSelectedItemId}
                measuredCm={screenCal.measuredCm}
                screenScale={screenCal.screenScale}
                onChangeMeasuredCm={handleChangeMeasuredCm}
                onResetScreenCalibration={handleResetScreenCalibration}
              />

              {/* Collapsible Print Instructions Card below calibration */}
              <PrintInstructionsCard
                pageOrientation={pageOrientation}
                onToggleOrientation={() =>
                  setPageOrientation((p) => (p === 'landscape' ? 'portrait' : 'landscape'))
                }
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
    </div>
  );
};

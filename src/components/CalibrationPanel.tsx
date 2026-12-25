import React, { useState, useRef, useEffect } from 'react';
import {
  Sliders,
  RotateCcw,
  Printer,
  Grid,
  Search,
  Sparkles,
  Info,
  Save,
  Download,
  Upload,
  Undo2,
  Redo2,
  Check,
  Type,
  Maximize2,
  Columns,
  Lock,
  Unlock,
  Crosshair,
  Monitor,
} from 'lucide-react';
import { BILL } from '../layoutConfig';
import { ItemOffsets } from './BillView';
import { CalibrationConfig } from '../calibrationStorage';

interface HoldStepperButtonProps {
  onStep: () => void;
  label: string;
  title?: string;
  className?: string;
}

const HoldStepperButton: React.FC<HoldStepperButtonProps> = ({
  onStep,
  label,
  title,
  className = '',
}) => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;

  const stop = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const start = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    onStepRef.current();
    stop();
    timerRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => {
        onStepRef.current();
      }, 80);
    }, 400);
  };

  useEffect(() => {
    return () => stop();
  }, []);

  return (
    <button
      type="button"
      title={title || label}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onStepRef.current();
        }
      }}
      className={`min-w-[40px] min-h-[40px] w-10 h-10 px-1 text-[11px] font-mono font-bold flex items-center justify-center rounded-lg bg-stone-850 hover:bg-stone-750 active:bg-amber-500 active:text-stone-950 transition border border-stone-700 text-stone-200 select-none cursor-pointer shrink-0 shadow-sm ${className}`}
      style={{ touchAction: 'manipulation' }}
    >
      {label}
    </button>
  );
};

interface EditableStepperInputProps {
  value: number;
  onChange: (val: number) => void;
  decimals?: number;
  wheelStep?: number;
  keyStep?: number;
  shiftStep?: number;
  min?: number;
  max?: number;
  className?: string;
  title?: string;
}

const EditableStepperInput: React.FC<EditableStepperInputProps> = ({
  value,
  onChange,
  decimals = 2,
  wheelStep = 0.1,
  keyStep = 0.1,
  shiftStep = 1.0,
  min,
  max,
  className = '',
  title,
}) => {
  const [text, setText] = useState<string>(value.toFixed(decimals));
  const [isFocused, setIsFocused] = useState<boolean>(false);

  useEffect(() => {
    if (!isFocused) {
      setText(value.toFixed(decimals));
    }
  }, [value, isFocused, decimals]);

  const commit = (rawText: string) => {
    let parsed = parseFloat(rawText);
    if (!isNaN(parsed)) {
      parsed = Math.round(parsed * 100) / 100;
      if (min !== undefined) parsed = Math.max(min, parsed);
      if (max !== undefined) parsed = Math.min(max, parsed);
      onChange(parsed);
      setText(parsed.toFixed(decimals));
    } else {
      setText(value.toFixed(decimals));
    }
  };

  const handleStep = (stepDelta: number) => {
    let nextVal = Math.round((value + stepDelta) * 100) / 100;
    if (min !== undefined) nextVal = Math.max(min, nextVal);
    if (max !== undefined) nextVal = Math.min(max, nextVal);
    onChange(nextVal);
    setText(nextVal.toFixed(decimals));
  };

  return (
    <input
      type="text"
      value={text}
      onFocus={() => setIsFocused(true)}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        setIsFocused(false);
        commit(text);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commit(text);
          (e.target as HTMLInputElement).blur();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const step = e.shiftKey ? shiftStep : keyStep;
          const delta = e.key === 'ArrowUp' ? step : -step;
          handleStep(delta);
        }
      }}
      onWheel={(e) => {
        if (isFocused) {
          e.preventDefault();
          const step = e.shiftKey ? shiftStep : wheelStep;
          const delta = e.deltaY < 0 ? step : -step;
          handleStep(delta);
        }
      }}
      title={title || 'Type exact value and press Enter. Arrow Up/Down or Mouse Wheel: ±0.1 (Shift: ±1.0)'}
      className={`min-w-[50px] flex-1 text-center h-10 bg-stone-900 border border-stone-700 rounded-lg text-amber-300 font-mono font-bold text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/50 ${className}`}
    />
  );
};

interface CalibrationPanelProps {
  globalOffsetX: number; // mm
  setGlobalOffsetX: (val: number | ((prev: number) => number)) => void;
  globalOffsetY: number; // mm
  setGlobalOffsetY: (val: number | ((prev: number) => number)) => void;
  originXOffsetCm: number; // cm
  setOriginXOffsetCm: (val: number | ((prev: number) => number)) => void;
  itemOffsets: ItemOffsets;
  setItemOffsets: (offsets: ItemOffsets) => void;
  normalFontSizePt: number;
  setNormalFontSizePt: (val: number | ((prev: number) => number)) => void;
  titleFontSizePt: number;
  setTitleFontSizePt: (val: number | ((prev: number) => number)) => void;
  netFontSizePt: number;
  setNetFontSizePt: (val: number | ((prev: number) => number)) => void;
  fontScalePercent: number;
  setFontScalePercent: (val: number | ((prev: number) => number)) => void;
  spacingMode: 'lock' | 'scale';
  setSpacingMode: (val: 'lock' | 'scale') => void;
  showGrid: boolean;
  setShowGrid: (val: boolean) => void;
  showTestMarks: boolean;
  setShowTestMarks: (val: boolean) => void;
  pageOrientation: 'landscape' | 'portrait';
  setPageOrientation: (val: 'landscape' | 'portrait') => void;
  lockedItemIds: Record<string, boolean>;
  onToggleLockItem: (id: string) => void;
  snapToHalfMm: boolean;
  setSnapToHalfMm: (val: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onResetSingleItem: (id: string) => void;
  onUpdateItemOffset: (
    id: string,
    patch: Partial<{ dx: number; dy: number; dpt: number }>
  ) => void;
  onPrintTestSheet: () => void;
  onResetFactoryDefaults: () => void;
  onSaveCalibration: () => void;
  onRevertToSaved: () => void;
  onExportSettings: () => void;
  onImportSettings: (imported: Partial<CalibrationConfig>) => void;
  isDirty: boolean;
  lastSavedAt: string | null;
  selectedItemId: string | null;
  setSelectedItemId: (id: string | null) => void;
  measuredCm: number;
  screenScale: number;
  onChangeMeasuredCm: (val: number) => void;
  onResetScreenCalibration: () => void;
}

export const CalibrationPanel: React.FC<CalibrationPanelProps> = ({
  globalOffsetX,
  setGlobalOffsetX,
  globalOffsetY,
  setGlobalOffsetY,
  originXOffsetCm,
  setOriginXOffsetCm,
  itemOffsets,
  setItemOffsets,
  normalFontSizePt,
  setNormalFontSizePt,
  titleFontSizePt,
  setTitleFontSizePt,
  netFontSizePt,
  setNetFontSizePt,
  fontScalePercent,
  setFontScalePercent,
  spacingMode,
  setSpacingMode,
  showGrid,
  setShowGrid,
  showTestMarks,
  setShowTestMarks,
  lockedItemIds,
  onToggleLockItem,
  snapToHalfMm,
  setSnapToHalfMm,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onResetSingleItem,
  onUpdateItemOffset,
  onPrintTestSheet,
  onResetFactoryDefaults,
  onSaveCalibration,
  onRevertToSaved,
  onExportSettings,
  onImportSettings,
  isDirty,
  lastSavedAt,
  selectedItemId,
  setSelectedItemId,
  measuredCm,
  screenScale,
  onChangeMeasuredCm,
  onResetScreenCalibration,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [measuredInput, setMeasuredInput] = useState<string>(measuredCm.toFixed(2));
  const [isMeasuredFocused, setIsMeasuredFocused] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isMeasuredFocused) {
      setMeasuredInput(measuredCm.toFixed(2));
    }
  }, [measuredCm, isMeasuredFocused]);

  // Auto-scroll table when selected item changes
  useEffect(() => {
    if (selectedItemId) {
      const el = document.getElementById(`row-${selectedItemId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [selectedItemId]);

  // Stepper helper for Global X (mm)
  const stepGlobalX = (delta: number) => {
    setGlobalOffsetX((prev) => Math.round((prev + delta) * 100) / 100);
  };

  // Stepper helper for Global Y (mm)
  const stepGlobalY = (delta: number) => {
    setGlobalOffsetY((prev) => Math.round((prev + delta) * 100) / 100);
  };

  // Stepper helper for Sprocket Strip (cm)
  const stepOriginX = (delta: number) => {
    setOriginXOffsetCm((prev) => Math.max(0, Math.round((prev + delta) * 100) / 100));
  };

  // Font size steppers (pt)
  const stepNormalFont = (delta: number) => {
    setNormalFontSizePt((prev) => Math.max(6, Math.min(24, Math.round((prev + delta) * 10) / 10)));
  };

  const stepTitleFont = (delta: number) => {
    setTitleFontSizePt((prev) => Math.max(8, Math.min(36, Math.round((prev + delta) * 10) / 10)));
  };

  const stepNetFont = (delta: number) => {
    setNetFontSizePt((prev) => Math.max(8, Math.min(30, Math.round((prev + delta) * 10) / 10)));
  };

  // Reset text sizes helper
  const handleResetTextSizes = () => {
    setNormalFontSizePt(12);
    setTitleFontSizePt(20);
    setNetFontSizePt(15);
    setFontScalePercent(100);
    setSpacingMode('lock');
  };

  // Per-item position adjustments (dx, dy)
  const handleItemOffsetChange = (itemId: string, axis: 'dx' | 'dy', deltaStr: string) => {
    const val = parseFloat(deltaStr);
    const newOffsets = { ...itemOffsets };
    const current = newOffsets[itemId] || { dx: 0, dy: 0, dpt: 0 };
    newOffsets[itemId] = {
      ...current,
      [axis]: isNaN(val) ? 0 : Math.round(val * 10) / 10,
    };
    setItemOffsets(newOffsets);
  };

  const handleNudgeItem = (itemId: string, axis: 'dx' | 'dy', amount: number) => {
    const current = itemOffsets[itemId] || { dx: 0, dy: 0, dpt: 0 };
    const newVal = Math.round((current[axis] + amount) * 10) / 10;
    const newOffsets = {
      ...itemOffsets,
      [itemId]: {
        ...current,
        [axis]: newVal,
      },
    };
    setItemOffsets(newOffsets);
  };

  // Per-item font size adjustment (dpt in pt)
  const handleItemSizeChange = (itemId: string, deltaStr: string) => {
    const val = parseFloat(deltaStr);
    const newOffsets = { ...itemOffsets };
    const current = newOffsets[itemId] || { dx: 0, dy: 0, dpt: 0 };
    newOffsets[itemId] = {
      ...current,
      dpt: isNaN(val) ? 0 : Math.round(val * 10) / 10,
    };
    setItemOffsets(newOffsets);
  };

  const handleNudgeItemSize = (itemId: string, amount: number) => {
    const current = itemOffsets[itemId] || { dx: 0, dy: 0, dpt: 0 };
    const newVal = Math.round(((current.dpt || 0) + amount) * 10) / 10;
    const newOffsets = {
      ...itemOffsets,
      [itemId]: {
        ...current,
        dpt: newVal,
      },
    };
    setItemOffsets(newOffsets);
  };

  // Arrow key nudging: Up/Down = 0.1, Shift + Up/Down = 1.0 (or 0.5 for font)
  const handleKeyDownNudge = (
    e: React.KeyboardEvent<HTMLInputElement>,
    itemId: string,
    axis: 'dx' | 'dy'
  ) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const step = e.shiftKey ? 1.0 : 0.1;
      const delta = e.key === 'ArrowUp' ? step : -step;
      handleNudgeItem(itemId, axis, delta);
    }
  };

  const handleKeyDownSizeNudge = (
    e: React.KeyboardEvent<HTMLInputElement>,
    itemId: string
  ) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const step = e.shiftKey ? 0.5 : 0.1;
      const delta = e.key === 'ArrowUp' ? step : -step;
      handleNudgeItemSize(itemId, delta);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        if (typeof parsed === 'object' && parsed !== null) {
          onImportSettings(parsed);
        } else {
          alert('Invalid calibration JSON file.');
        }
      } catch (err) {
        alert('Failed to parse calibration JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Filter items
  const filteredItems = BILL.filter((item) => {
    const matchesSearch =
      item.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.text && item.text.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.field && item.field.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;

    if (activeCategory === 'all') return true;
    if (activeCategory === 'header') return ['title', 'addr', 'tel'].includes(item.id);
    if (activeCategory === 'cust-prod')
      return ['custLbl', 'custVal', 'prodLbl', 'prodVal', 'vehEcho', 'vehLbl', 'vehVal'].includes(
        item.id
      );
    if (activeCategory === 'w1') return item.id.startsWith('w1');
    if (activeCategory === 'w2') return item.id.startsWith('w2');
    if (activeCategory === 'net') return item.id.startsWith('net');

    return true;
  });

  const modifiedItemsCount = Object.keys(itemOffsets).filter(
    (k) =>
      (itemOffsets[k]?.dx || 0) !== 0 ||
      (itemOffsets[k]?.dy || 0) !== 0 ||
      (itemOffsets[k]?.dpt || 0) !== 0
  ).length;

  // Selected item inspector details
  const selectedItem = BILL.find((b) => b.id === selectedItemId);
  const selectedOffset = (selectedItemId && itemOffsets[selectedItemId]) || {
    dx: 0,
    dy: 0,
    dpt: 0,
  };
  const selectedBasePt = selectedItem
    ? selectedItem.cls === 'title'
      ? titleFontSizePt
      : selectedItem.cls === 'net'
      ? netFontSizePt
      : normalFontSizePt
    : 12;
  const scaleMult = (fontScalePercent || 100) / 100;
  const selectedEffectivePt = Math.max(
    6,
    Math.min(40, Math.round((selectedBasePt + (selectedOffset.dpt || 0)) * scaleMult * 10) / 10)
  );
  const selectedAbsXcm = selectedItem
    ? selectedItem.x + originXOffsetCm + (globalOffsetX + selectedOffset.dx) / 10
    : 0;
  const selectedAbsYcm = selectedItem ? selectedItem.y + (globalOffsetY + selectedOffset.dy) / 10 : 0;

  // Selected item direct inspector update helpers
  const handleSetSelectedAbsX = (newXcm: number) => {
    if (!selectedItem) return;
    const newDx = (newXcm - selectedItem.x - originXOffsetCm) * 10 - globalOffsetX;
    onUpdateItemOffset(selectedItem.id, { dx: Math.round(newDx * 100) / 100 });
  };

  const handleSetSelectedAbsY = (newYcm: number) => {
    if (!selectedItem) return;
    const newDy = (newYcm - selectedItem.y) * 10 - globalOffsetY;
    onUpdateItemOffset(selectedItem.id, { dy: Math.round(newDy * 100) / 100 });
  };

  const handleSetSelectedFontSize = (newPt: number) => {
    if (!selectedItem) return;
    const clamped = Math.max(6, Math.min(40, newPt));
    const newDpt = Math.round(((clamped / scaleMult) - selectedBasePt) * 10) / 10;
    onUpdateItemOffset(selectedItem.id, { dpt: newDpt });
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl overflow-hidden shadow-xl text-stone-100 flex flex-col">
      {/* Hidden File Input for Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Sticky Top Header & Save Toolbar (Always visible while scrolling) */}
      <div className="sticky top-0 z-20 bg-stone-900/95 backdrop-blur-md border-b border-stone-800 p-3 sm:p-4 space-y-2.5 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold font-mono text-stone-100 uppercase tracking-wider">
                  Calibration Control
                </h2>
                {modifiedItemsCount > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] font-mono rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {modifiedItemsCount} custom
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Save Status Badge */}
          <div className="flex items-center gap-1.5 text-xs font-mono">
            {isDirty ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold animate-pulse">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Unsaved changes</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                <Check className="w-3.5 h-3.5" />
                <span>Saved ✓ {lastSavedAt ? `@ ${lastSavedAt}` : ''}</span>
              </span>
            )}
          </div>
        </div>

        {/* Primary Save, Undo/Redo & Backup Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          {/* Main Save Calibration Button */}
          <button
            type="button"
            onClick={onSaveCalibration}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-mono font-bold text-xs transition cursor-pointer shadow-md ${
              isDirty
                ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-amber-500/25 ring-2 ring-amber-400/50'
                : 'bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700'
            }`}
            title="Save calibration offsets & text sizes to browser localStorage"
          >
            <Save className="w-4 h-4" />
            <span>Save Calibration</span>
          </button>

          {/* Revert to Saved Button */}
          <button
            type="button"
            onClick={onRevertToSaved}
            disabled={!isDirty}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-mono text-xs border transition ${
              isDirty
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-50'
            }`}
            title="Discard current unsaved changes and reload last saved calibration"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Revert to Saved</span>
          </button>

          {/* Undo Button */}
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-mono text-xs border transition ${
              canUndo
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-40'
            }`}
            title="Undo last movement or resize (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>

          {/* Redo Button */}
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-mono text-xs border transition ${
              canRedo
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-40'
            }`}
            title="Redo (Ctrl+Shift+Z or Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>

          {/* Export Settings */}
          <button
            type="button"
            onClick={onExportSettings}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-750 text-stone-300 border border-stone-700 font-mono text-xs cursor-pointer transition"
            title="Download calibration.json backup file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          {/* Import Settings */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-750 text-stone-300 border border-stone-700 font-mono text-xs cursor-pointer transition"
            title="Load calibration settings from a JSON file"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>

          {/* Permanent Reset ALL to original Button */}
          <button
            type="button"
            onClick={onResetFactoryDefaults}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-stone-900 hover:bg-red-950/40 text-stone-400 hover:text-red-300 border border-stone-800 hover:border-red-800/80 font-mono text-xs cursor-pointer transition ml-auto"
            title="Reset ALL items, offsets, and font sizes to original factory defaults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset ALL to original</span>
          </button>
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="p-4 space-y-5 text-xs font-mono">
        {/* Quick Toggles: Grid, Ruler, Snap to 0.5 mm & Test Sheet */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pb-4 border-b border-stone-800">
          {/* Show Grid */}
          <label className="flex items-center gap-2 p-2.5 rounded-lg bg-stone-800/80 border border-stone-700/60 hover:bg-stone-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
              className="rounded border-stone-600 text-amber-500 focus:ring-amber-500 bg-stone-900"
            />
            <Grid className="w-4 h-4 text-stone-400 shrink-0" />
            <span className="text-stone-300 font-medium truncate">1 cm Grid</span>
          </label>

          {/* Show Test Marks in Preview */}
          <label className="flex items-center gap-2 p-2.5 rounded-lg bg-stone-800/80 border border-stone-700/60 hover:bg-stone-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showTestMarks}
              onChange={(e) => setShowTestMarks(e.target.checked)}
              className="rounded border-stone-600 text-amber-500 focus:ring-amber-500 bg-stone-900"
            />
            <Sparkles className="w-4 h-4 text-stone-400 shrink-0" />
            <span className="text-stone-300 font-medium truncate">Rulers</span>
          </label>

          {/* Snap to 0.5 mm Checkbox */}
          <label className="flex items-center gap-2 p-2.5 rounded-lg bg-stone-800/80 border border-stone-700/60 hover:bg-stone-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={snapToHalfMm}
              onChange={(e) => setSnapToHalfMm(e.target.checked)}
              className="rounded border-stone-600 text-amber-500 focus:ring-amber-500 bg-stone-900"
            />
            <Crosshair className="w-4 h-4 text-stone-400 shrink-0" />
            <span className="text-stone-300 font-medium truncate">Snap 0.5mm</span>
          </label>

          {/* Print Test Sheet Button */}
          <button
            type="button"
            onClick={onPrintTestSheet}
            className="flex items-center justify-center gap-1.5 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-300 hover:bg-amber-500/20 active:bg-amber-500/30 font-bold transition cursor-pointer"
            title="Prints bill with 1cm ruler ticks and (0,0) crossmark for window light overlay"
          >
            <Printer className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Test Sheet</span>
          </button>
        </div>

        {/* DEDICATED "SELECTED ITEM" INSPECTOR PANEL */}
        {selectedItem && (
          <div className="bg-amber-500/10 border-2 border-amber-500/50 rounded-xl p-3.5 space-y-3 shadow-lg">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-amber-400 text-xs font-mono uppercase tracking-wide">
                  SELECTED: {selectedItem.id}
                </span>
                <span className="text-stone-400 text-[10px] truncate max-w-[160px]">
                  {selectedItem.text || `field:${selectedItem.field}`}
                </span>

                {/* Lock Toggle */}
                <button
                  type="button"
                  onClick={() => onToggleLockItem(selectedItem.id)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer transition ${
                    lockedItemIds[selectedItem.id]
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : 'bg-stone-800 text-stone-400 border-stone-700 hover:text-stone-200'
                  }`}
                  title={
                    lockedItemIds[selectedItem.id]
                      ? 'Unlock item to enable moving'
                      : 'Lock item to prevent accidental movement'
                  }
                >
                  {lockedItemIds[selectedItem.id] ? (
                    <>
                      <Lock className="w-3 h-3 text-amber-400" />
                      <span>Locked</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3" />
                      <span>Unlocked</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Reset this item */}
                <button
                  type="button"
                  onClick={() => onResetSingleItem(selectedItem.id)}
                  className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-amber-300 border border-stone-700 cursor-pointer transition"
                  title="Restore this item to factory default coordinates and font size"
                >
                  <RotateCcw className="w-3 h-3 text-amber-400" />
                  <span>Reset this item</span>
                </button>

                {/* Deselect button */}
                <button
                  type="button"
                  onClick={() => setSelectedItemId(null)}
                  className="px-2 py-1 text-[11px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer"
                  title="Deselect (Esc)"
                >
                  Deselect (Esc)
                </button>
              </div>
            </div>

            {/* 3 Editable inputs: X (cm), Y (cm), Font Size (pt) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* X position (cm) */}
              <div className="bg-stone-900/95 p-2.5 rounded-lg border border-stone-800 space-y-1">
                <div className="flex justify-between items-center text-[11px] text-stone-400">
                  <span>X Position</span>
                  <span className="text-amber-400 font-bold">{selectedAbsXcm.toFixed(2)} cm</span>
                </div>
                <div className="flex items-center gap-1">
                  <HoldStepperButton
                    onStep={() => handleSetSelectedAbsX(selectedAbsXcm - 0.1)}
                    label="-0.1"
                  />
                  <EditableStepperInput
                    value={selectedAbsXcm}
                    onChange={handleSetSelectedAbsX}
                    decimals={2}
                    title="Exact X in cm. Wheel or Up/Down: ±0.1 cm"
                  />
                  <HoldStepperButton
                    onStep={() => handleSetSelectedAbsX(selectedAbsXcm + 0.1)}
                    label="+0.1"
                  />
                </div>
              </div>

              {/* Y position (cm) */}
              <div className="bg-stone-900/95 p-2.5 rounded-lg border border-stone-800 space-y-1">
                <div className="flex justify-between items-center text-[11px] text-stone-400">
                  <span>Y Position</span>
                  <span className="text-amber-400 font-bold">{selectedAbsYcm.toFixed(2)} cm</span>
                </div>
                <div className="flex items-center gap-1">
                  <HoldStepperButton
                    onStep={() => handleSetSelectedAbsY(selectedAbsYcm - 0.1)}
                    label="-0.1"
                  />
                  <EditableStepperInput
                    value={selectedAbsYcm}
                    onChange={handleSetSelectedAbsY}
                    decimals={2}
                    title="Exact Y in cm. Wheel or Up/Down: ±0.1 cm"
                  />
                  <HoldStepperButton
                    onStep={() => handleSetSelectedAbsY(selectedAbsYcm + 0.1)}
                    label="+0.1"
                  />
                </div>
              </div>

              {/* Font Size (pt) */}
              <div className="bg-stone-900/95 p-2.5 rounded-lg border border-stone-800 space-y-1">
                <div className="flex justify-between items-center text-[11px] text-stone-400">
                  <span>Font Size</span>
                  <span className="text-amber-400 font-bold">{selectedEffectivePt.toFixed(1)} pt</span>
                </div>
                <div className="flex items-center gap-1">
                  <HoldStepperButton
                    onStep={() => handleSetSelectedFontSize(selectedEffectivePt - 0.5)}
                    label="-0.5"
                  />
                  <EditableStepperInput
                    value={selectedEffectivePt}
                    onChange={handleSetSelectedFontSize}
                    decimals={1}
                    min={6}
                    max={40}
                    title="Font size in pt (6 to 40 pt). Wheel or Up/Down: ±0.5 pt"
                  />
                  <HoldStepperButton
                    onStep={() => handleSetSelectedFontSize(selectedEffectivePt + 0.5)}
                    label="+0.5"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 1. GLOBAL HARDWARE OFFSETS (Non-overlapping Flex/Grid Cards with Stepper Rows) */}
        <div className="bg-stone-950/60 p-4 rounded-xl border border-stone-800 space-y-3.5">
          {/* Section Header: Hint text and readout on separate lines to avoid collision */}
          <div className="flex flex-col gap-1.5 pb-2 border-b border-stone-850">
            <div className="flex items-center gap-2">
              <span className="font-bold text-stone-200 text-xs tracking-wider uppercase">
                GLOBAL HARDWARE OFFSETS
              </span>
              <span className="text-[10px] text-stone-500 font-mono">
                (Press & hold repeats after 400ms)
              </span>
            </div>
            <div className="text-[11px] text-stone-400">
              Compensates for tractor feed pin position and platen alignment without altering bill coordinates.
            </div>
            {/* Dedicated Readout Line */}
            <div className="flex items-center gap-2 flex-wrap text-xs font-mono text-amber-400 font-bold pt-0.5">
              <span className="bg-stone-900 px-2.5 py-1 rounded border border-stone-800 text-stone-300">
                Global X:{' '}
                <span className="text-amber-400 font-bold">
                  {globalOffsetX >= 0 ? `+${globalOffsetX.toFixed(2)}` : globalOffsetX.toFixed(2)} mm
                </span>
              </span>
              <span className="bg-stone-900 px-2.5 py-1 rounded border border-stone-800 text-stone-300">
                Global Y:{' '}
                <span className="text-amber-400 font-bold">
                  {globalOffsetY >= 0 ? `+${globalOffsetY.toFixed(2)}` : globalOffsetY.toFixed(2)} mm
                </span>
              </span>
              <span className="bg-stone-900 px-2.5 py-1 rounded border border-stone-800 text-stone-300">
                Sprocket Strip:{' '}
                <span className="text-cyan-400 font-bold">{originXOffsetCm.toFixed(2)} cm</span>
              </span>
            </div>
          </div>

          {/* Three Non-Overlapping Stepper Cards that wrap cleanly on narrow screens */}
          <div className="flex flex-wrap gap-3.5">
            {/* Card 1: Global X (Left / Right) */}
            <div className="flex-1 min-w-[280px] bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 flex flex-col justify-between space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-200 text-xs uppercase tracking-wide">
                    Global X
                  </span>
                  <span className="text-[10px] text-stone-400 ml-1.5">(Left / Right)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalOffsetX(0)}
                  className="px-2 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer transition"
                  title="Reset Global X to 0 mm"
                >
                  Reset
                </button>
              </div>

              {/* Dedicated Card Readout Line */}
              <div className="flex items-baseline justify-between text-xs font-mono">
                <span className="text-[11px] text-stone-400">Position Offset:</span>
                <span className="text-amber-400 font-bold text-sm">
                  {globalOffsetX > 0 ? `+${globalOffsetX.toFixed(2)}` : globalOffsetX.toFixed(2)} mm
                </span>
              </div>

              {/* Stepper Row: [ -1 ] [ -0.1 ] [ -0.01 ] [ input ] [ +0.01 ] [ +0.1 ] [ +1 ] */}
              <div className="flex items-center justify-between gap-1 w-full overflow-x-auto py-1">
                <HoldStepperButton onStep={() => stepGlobalX(-1)} label="-1" title="-1.0 mm" />
                <HoldStepperButton onStep={() => stepGlobalX(-0.1)} label="-0.1" title="-0.1 mm" />
                <HoldStepperButton onStep={() => stepGlobalX(-0.01)} label="-0.01" title="-0.01 mm" />
                <EditableStepperInput
                  value={globalOffsetX}
                  onChange={(val) => setGlobalOffsetX(val)}
                  decimals={2}
                  wheelStep={0.1}
                  keyStep={0.1}
                  shiftStep={1.0}
                  title="Global X (mm). Arrow Up/Down or Wheel: ±0.1 mm (Shift: ±1.0 mm)"
                />
                <HoldStepperButton onStep={() => stepGlobalX(0.01)} label="+0.01" title="+0.01 mm" />
                <HoldStepperButton onStep={() => stepGlobalX(0.1)} label="+0.1" title="+0.1 mm" />
                <HoldStepperButton onStep={() => stepGlobalX(1)} label="+1" title="+1.0 mm" />
              </div>
            </div>

            {/* Card 2: Global Y (Top / Bottom) */}
            <div className="flex-1 min-w-[280px] bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 flex flex-col justify-between space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-200 text-xs uppercase tracking-wide">
                    Global Y
                  </span>
                  <span className="text-[10px] text-stone-400 ml-1.5">(Top / Bottom)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalOffsetY(0)}
                  className="px-2 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer transition"
                  title="Reset Global Y to 0 mm"
                >
                  Reset
                </button>
              </div>

              {/* Dedicated Card Readout Line */}
              <div className="flex items-baseline justify-between text-xs font-mono">
                <span className="text-[11px] text-stone-400">Position Offset:</span>
                <span className="text-amber-400 font-bold text-sm">
                  {globalOffsetY > 0 ? `+${globalOffsetY.toFixed(2)}` : globalOffsetY.toFixed(2)} mm
                </span>
              </div>

              {/* Stepper Row: [ -1 ] [ -0.1 ] [ -0.01 ] [ input ] [ +0.01 ] [ +0.1 ] [ +1 ] */}
              <div className="flex items-center justify-between gap-1 w-full overflow-x-auto py-1">
                <HoldStepperButton onStep={() => stepGlobalY(-1)} label="-1" title="-1.0 mm" />
                <HoldStepperButton onStep={() => stepGlobalY(-0.1)} label="-0.1" title="-0.1 mm" />
                <HoldStepperButton onStep={() => stepGlobalY(-0.01)} label="-0.01" title="-0.01 mm" />
                <EditableStepperInput
                  value={globalOffsetY}
                  onChange={(val) => setGlobalOffsetY(val)}
                  decimals={2}
                  wheelStep={0.1}
                  keyStep={0.1}
                  shiftStep={1.0}
                  title="Global Y (mm). Arrow Up/Down or Wheel: ±0.1 mm (Shift: ±1.0 mm)"
                />
                <HoldStepperButton onStep={() => stepGlobalY(0.01)} label="+0.01" title="+0.01 mm" />
                <HoldStepperButton onStep={() => stepGlobalY(0.1)} label="+0.1" title="+0.1 mm" />
                <HoldStepperButton onStep={() => stepGlobalY(1)} label="+1" title="+1.0 mm" />
              </div>
            </div>

            {/* Card 3: Sprocket Strip (ORIGIN_X_OFFSET_CM) */}
            <div className="flex-1 min-w-[280px] bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 flex flex-col justify-between space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-200 text-xs uppercase tracking-wide">
                    Sprocket Strip
                  </span>
                  <span className="text-[10px] text-cyan-400 ml-1.5">(ORIGIN_X)</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setOriginXOffsetCm(0)}
                    className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700 cursor-pointer"
                    title="Zero origin offset"
                  >
                    0cm
                  </button>
                  <button
                    type="button"
                    onClick={() => setOriginXOffsetCm(1.3)}
                    className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700 cursor-pointer"
                    title="1.3 cm standard 9.5-in tractor margin"
                  >
                    1.3cm
                  </button>
                  <button
                    type="button"
                    onClick={() => setOriginXOffsetCm(0)}
                    className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer"
                    title="Reset to 0"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {/* Dedicated Card Readout Line */}
              <div className="flex items-baseline justify-between text-xs font-mono">
                <span className="text-[11px] text-stone-400">Left Edge Margin:</span>
                <span className="text-cyan-400 font-bold text-sm">
                  {originXOffsetCm.toFixed(2)} cm
                </span>
              </div>

              {/* Stepper Row: [ -1 ] [ -0.1 ] [ -0.01 ] [ input ] [ +0.01 ] [ +0.1 ] [ +1 ] in cm */}
              <div className="flex items-center justify-between gap-1 w-full overflow-x-auto py-1">
                <HoldStepperButton onStep={() => stepOriginX(-1)} label="-1" title="-1.0 cm" />
                <HoldStepperButton onStep={() => stepOriginX(-0.1)} label="-0.1" title="-0.1 cm" />
                <HoldStepperButton onStep={() => stepOriginX(-0.01)} label="-0.01" title="-0.01 cm" />
                <EditableStepperInput
                  value={originXOffsetCm}
                  onChange={(val) => setOriginXOffsetCm(Math.max(0, val))}
                  decimals={2}
                  min={0}
                  max={10}
                  wheelStep={0.1}
                  keyStep={0.1}
                  shiftStep={1.0}
                  title="Sprocket Strip Margin (cm). Arrow Up/Down or Wheel: ±0.1 cm (Shift: ±1.0 cm)"
                />
                <HoldStepperButton onStep={() => stepOriginX(0.01)} label="+0.01" title="+0.01 cm" />
                <HoldStepperButton onStep={() => stepOriginX(0.1)} label="+0.1" title="+0.1 cm" />
                <HoldStepperButton onStep={() => stepOriginX(1)} label="+1" title="+1.0 cm" />
              </div>
            </div>
          </div>
        </div>

        {/* 2. TEXT SIZE & TYPOGRAPHY SECTION */}
        <div className="bg-stone-950/60 p-4 rounded-xl border border-stone-800 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-stone-850">
            <div className="flex items-center gap-2">
              <div className="p-1 bg-amber-500/20 text-amber-400 rounded">
                <Type className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-stone-200 text-xs tracking-wider uppercase">
                  TEXT SIZE & TYPOGRAPHY
                </span>
                <span className="text-[10px] text-stone-500 font-mono block">
                  Cap-top positioning preserves row baselines when text is enlarged
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetTextSizes}
              className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded bg-stone-850 hover:bg-stone-750 text-stone-300 hover:text-white border border-stone-700 cursor-pointer transition"
              title="Reset Normal (12pt), Title (20pt), Net (15pt), Scale (100%), Spacing (Lock 10 CPI)"
            >
              <RotateCcw className="w-3 h-3 text-amber-400" />
              <span>Reset text sizes</span>
            </button>
          </div>

          {/* Three Font Size Steppers (Normal, Title, Net Weight) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Normal Text Size */}
            <div className="bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 space-y-2 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-200 text-xs">NORMAL TEXT</span>
                  <span className="text-[10px] text-stone-500 ml-1.5">(Default 12 pt)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNormalFontSizePt(12)}
                  className="px-2 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer"
                  title="Reset to 12 pt"
                >
                  12 pt
                </button>
              </div>

              <div className="flex items-baseline justify-between text-xs font-mono">
                <span className="text-[11px] text-stone-400">Effective:</span>
                <span className="text-amber-400 font-bold text-sm">
                  {Math.round(normalFontSizePt * (fontScalePercent / 100) * 10) / 10} pt
                </span>
              </div>

              {/* Stepper: [ -0.5 ] [ -0.1 ] [ input ] [ +0.1 ] [ +0.5 ] */}
              <div className="flex items-center justify-between gap-1 w-full overflow-x-auto py-1">
                <HoldStepperButton onStep={() => stepNormalFont(-0.5)} label="-0.5" title="-0.5 pt" />
                <HoldStepperButton onStep={() => stepNormalFont(-0.1)} label="-0.1" title="-0.1 pt" />
                <EditableStepperInput
                  value={normalFontSizePt}
                  onChange={(val) => setNormalFontSizePt(Math.max(6, Math.min(24, val)))}
                  decimals={1}
                  wheelStep={0.1}
                  keyStep={0.1}
                  shiftStep={0.5}
                  min={6}
                  max={24}
                  title="Normal font size in pt. Wheel/Arrows: ±0.1 (Shift: ±0.5)"
                />
                <HoldStepperButton onStep={() => stepNormalFont(0.1)} label="+0.1" title="+0.1 pt" />
                <HoldStepperButton onStep={() => stepNormalFont(0.5)} label="+0.5" title="+0.5 pt" />
              </div>
            </div>

            {/* Title Size ("KMK FOOD PRODUCTS") */}
            <div className="bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 space-y-2 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-200 text-xs">TITLE TEXT</span>
                  <span className="text-[10px] text-stone-500 ml-1.5">(Default 20 pt)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTitleFontSizePt(20)}
                  className="px-2 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer"
                  title="Reset to 20 pt"
                >
                  20 pt
                </button>
              </div>

              <div className="flex items-baseline justify-between text-xs font-mono">
                <span className="text-[11px] text-stone-400">Effective:</span>
                <span className="text-amber-400 font-bold text-sm">
                  {Math.round(titleFontSizePt * (fontScalePercent / 100) * 10) / 10} pt
                </span>
              </div>

              {/* Stepper: [ -0.5 ] [ -0.1 ] [ input ] [ +0.1 ] [ +0.5 ] */}
              <div className="flex items-center justify-between gap-1 w-full overflow-x-auto py-1">
                <HoldStepperButton onStep={() => stepTitleFont(-0.5)} label="-0.5" title="-0.5 pt" />
                <HoldStepperButton onStep={() => stepTitleFont(-0.1)} label="-0.1" title="-0.1 pt" />
                <EditableStepperInput
                  value={titleFontSizePt}
                  onChange={(val) => setTitleFontSizePt(Math.max(8, Math.min(36, val)))}
                  decimals={1}
                  wheelStep={0.1}
                  keyStep={0.1}
                  shiftStep={0.5}
                  min={8}
                  max={36}
                  title="Title font size in pt. Wheel/Arrows: ±0.1 (Shift: ±0.5)"
                />
                <HoldStepperButton onStep={() => stepTitleFont(0.1)} label="+0.1" title="+0.1 pt" />
                <HoldStepperButton onStep={() => stepTitleFont(0.5)} label="+0.5" title="+0.5 pt" />
              </div>
            </div>

            {/* Net Weight Size */}
            <div className="bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 space-y-2 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-200 text-xs">NET WEIGHT</span>
                  <span className="text-[10px] text-stone-500 ml-1.5">(Default 15 pt)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNetFontSizePt(15)}
                  className="px-2 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer"
                  title="Reset to 15 pt"
                >
                  15 pt
                </button>
              </div>

              <div className="flex items-baseline justify-between text-xs font-mono">
                <span className="text-[11px] text-stone-400">Effective:</span>
                <span className="text-amber-400 font-bold text-sm">
                  {Math.round(netFontSizePt * (fontScalePercent / 100) * 10) / 10} pt
                </span>
              </div>

              {/* Stepper: [ -0.5 ] [ -0.1 ] [ input ] [ +0.1 ] [ +0.5 ] */}
              <div className="flex items-center justify-between gap-1 w-full overflow-x-auto py-1">
                <HoldStepperButton onStep={() => stepNetFont(-0.5)} label="-0.5" title="-0.5 pt" />
                <HoldStepperButton onStep={() => stepNetFont(-0.1)} label="-0.1" title="-0.1 pt" />
                <EditableStepperInput
                  value={netFontSizePt}
                  onChange={(val) => setNetFontSizePt(Math.max(8, Math.min(30, val)))}
                  decimals={1}
                  wheelStep={0.1}
                  keyStep={0.1}
                  shiftStep={0.5}
                  min={8}
                  max={30}
                  title="Net weight font size in pt. Wheel/Arrows: ±0.1 (Shift: ±0.5)"
                />
                <HoldStepperButton onStep={() => stepNetFont(0.1)} label="+0.1" title="+0.1 pt" />
                <HoldStepperButton onStep={() => stepNetFont(0.5)} label="+0.5" title="+0.5 pt" />
              </div>
            </div>
          </div>

          {/* Scale all text % and Character Spacing Mode */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* Scale All Text % (80% - 130%) */}
            <div className="bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-bold text-stone-200 text-xs">Scale All Text %</span>
                  <span className="text-[10px] text-stone-500 font-mono">(80% - 130%)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFontScalePercent(100)}
                  className="px-2 py-0.5 text-[10px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-stone-200 border border-stone-700 cursor-pointer"
                  title="Reset scale to 100%"
                >
                  100%
                </button>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <input
                  type="range"
                  min="80"
                  max="130"
                  step="1"
                  value={fontScalePercent}
                  onChange={(e) => setFontScalePercent(parseInt(e.target.value, 10) || 100)}
                  className="flex-1 accent-amber-500 cursor-pointer"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="80"
                    max="130"
                    step="1"
                    value={fontScalePercent}
                    onChange={(e) => setFontScalePercent(parseInt(e.target.value, 10) || 100)}
                    className="w-16 text-center py-1 bg-stone-950 border border-stone-700 rounded text-xs font-mono font-bold text-amber-400"
                  />
                  <span className="text-stone-400 text-xs font-mono">%</span>
                </div>
              </div>
            </div>

            {/* Character Spacing Toggle */}
            <div className="bg-stone-900/90 p-3.5 rounded-xl border border-stone-800 space-y-2">
              <div className="flex items-center gap-1.5">
                <Columns className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-bold text-stone-200 text-xs">Character Spacing</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setSpacingMode('lock')}
                  className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                    spacingMode === 'lock'
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                      : 'bg-stone-850 border-stone-750 text-stone-400 hover:text-stone-200 hover:bg-stone-800'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center gap-1">
                    <span>Lock to 10 CPI</span>
                    {spacingMode === 'lock' && <span className="text-[10px] text-amber-400">●</span>}
                  </div>
                  <div className="text-[10px] text-stone-400 mt-0.5 leading-tight">
                    Columns stay strictly aligned to 0.254 cm / 0.5 cm
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSpacingMode('scale')}
                  className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                    spacingMode === 'scale'
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                      : 'bg-stone-850 border-stone-750 text-stone-400 hover:text-stone-200 hover:bg-stone-800'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center gap-1">
                    <span>Scale with font</span>
                    {spacingMode === 'scale' && <span className="text-[10px] text-amber-400">●</span>}
                  </div>
                  <div className="text-[10px] text-stone-400 mt-0.5 leading-tight">
                    Pitch expands & contracts proportionally with font
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 3. PER-ITEM FINE-TUNING TABLE (Includes Lock toggle, Size (pt) column, and direct actions) */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-stone-200 uppercase tracking-wide">
                Per-Item Calibration Table
              </span>
              <span className="text-[10px] text-amber-400/90 hidden sm:inline-block">
                (Click row to highlight in preview)
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1 flex-wrap">
              {[
                { id: 'all', label: 'All (32)' },
                { id: 'header', label: 'Header' },
                { id: 'cust-prod', label: 'Cust/Prod' },
                { id: 'w1', label: '1st Wt' },
                { id: 'w2', label: '2nd Wt' },
                { id: 'net', label: 'Net Wt' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-2 py-0.5 rounded text-[10px] transition cursor-pointer ${
                    activeCategory === cat.id
                      ? 'bg-amber-500 text-stone-950 font-bold'
                      : 'bg-stone-800 text-stone-400 hover:text-stone-200 hover:bg-stone-700'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 transform -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search items by ID, text, or field name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-stone-950 border border-stone-800 rounded text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Table Container */}
          <div className="max-h-[380px] overflow-y-auto border border-stone-800 rounded-lg bg-stone-950 shadow-inner">
            <table className="w-full text-left border-collapse">
              <thead className="bg-stone-900 sticky top-0 text-[10px] text-stone-400 border-b border-stone-800 z-10 select-none">
                <tr>
                  <th className="py-2 px-2 font-semibold text-center w-8">Lock</th>
                  <th className="py-2 px-3 font-semibold">Item ID</th>
                  <th className="py-2 px-2 font-semibold">Pos</th>
                  <th className="py-2 px-2 font-semibold">Content</th>
                  <th className="py-2 px-2 font-semibold text-center">Size (pt)</th>
                  <th className="py-2 px-2 font-semibold text-center">dX (mm)</th>
                  <th className="py-2 px-2 font-semibold text-center">dY (mm)</th>
                  <th className="py-2 px-2 font-semibold text-right">Reset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-850 text-[11px]">
                {filteredItems.map((item) => {
                  const currentOffset = itemOffsets[item.id] || { dx: 0, dy: 0, dpt: 0 };
                  const isModified =
                    currentOffset.dx !== 0 ||
                    currentOffset.dy !== 0 ||
                    (currentOffset.dpt || 0) !== 0;
                  const isSelected = selectedItemId === item.id;
                  const isLocked = !!lockedItemIds[item.id];

                  return (
                    <tr
                      key={item.id}
                      id={`row-${item.id}`}
                      tabIndex={0}
                      className={`hover:bg-stone-900 transition-colors cursor-pointer outline-none ${
                        isSelected
                          ? 'bg-amber-500/15 ring-1 ring-inset ring-amber-500/50'
                          : ''
                      } ${isModified ? 'text-amber-200' : 'text-stone-300'}`}
                      onClick={() => setSelectedItemId(item.id)}
                      onFocus={() => setSelectedItemId(item.id)}
                    >
                      {/* Lock Toggle Icon */}
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLockItem(item.id);
                          }}
                          className={`p-1 rounded cursor-pointer transition ${
                            isLocked
                              ? 'text-amber-400 hover:bg-amber-500/20'
                              : 'text-stone-600 hover:text-stone-300 hover:bg-stone-800'
                          }`}
                          title={isLocked ? 'Item is locked from dragging' : 'Lock item'}
                        >
                          {isLocked ? (
                            <Lock className="w-3.5 h-3.5 text-amber-400" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5 text-stone-600 hover:text-stone-400" />
                          )}
                        </button>
                      </td>

                      <td className="py-2 px-3 font-mono font-bold text-stone-200">
                        <div className="flex items-center gap-1.5">
                          <span className={isSelected ? 'text-amber-400 font-extrabold' : ''}>
                            {item.id}
                          </span>
                          {item.cls === 'title' && (
                            <span className="text-[9px] px-1 py-0.2 bg-blue-900/50 text-blue-300 rounded">
                              title
                            </span>
                          )}
                          {item.cls === 'net' && (
                            <span className="text-[9px] px-1 py-0.2 bg-purple-900/50 text-purple-300 rounded">
                              net
                            </span>
                          )}
                          {item.align === 'right' && (
                            <span className="text-[9px] px-1 py-0.2 bg-emerald-900/50 text-emerald-300 rounded">
                              right
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2 px-2 font-mono text-stone-400 whitespace-nowrap text-[10px]">
                        {item.x.toFixed(1)}, {item.y.toFixed(1)}
                      </td>

                      <td className="py-2 px-2 font-mono text-stone-400 max-w-[120px] truncate text-[10px]">
                        {item.text || `field:${item.field}`}
                      </td>

                      {/* Size (pt) adjustment control */}
                      <td className="py-1.5 px-2">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNudgeItemSize(item.id, -0.5);
                            }}
                            className="w-5 h-5 flex items-center justify-center bg-stone-850 hover:bg-stone-700 text-stone-400 rounded text-[10px]"
                            title="-0.5 pt"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            step="0.1"
                            value={currentOffset.dpt || 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedItemId(item.id);
                            }}
                            onFocus={() => setSelectedItemId(item.id)}
                            onKeyDown={(e) => handleKeyDownSizeNudge(e, item.id)}
                            onChange={(e) => handleItemSizeChange(item.id, e.target.value)}
                            className={`w-12 text-center py-0.5 rounded text-[11px] font-mono border focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                              (currentOffset.dpt || 0) !== 0
                                ? 'bg-amber-950/40 border-amber-600/60 text-amber-300 font-bold'
                                : 'bg-stone-900 border-stone-800 text-stone-300'
                            }`}
                            title="Arrow keys: ±0.1 pt, Shift + Arrow: ±0.5 pt"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNudgeItemSize(item.id, 0.5);
                            }}
                            className="w-5 h-5 flex items-center justify-center bg-stone-850 hover:bg-stone-700 text-stone-400 rounded text-[10px]"
                            title="+0.5 pt"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* dX control */}
                      <td className="py-1.5 px-2">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNudgeItem(item.id, 'dx', -0.5);
                            }}
                            className="w-5 h-5 flex items-center justify-center bg-stone-850 hover:bg-stone-700 text-stone-400 rounded text-[10px]"
                            title="-0.5 mm"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            step="0.1"
                            value={currentOffset.dx}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedItemId(item.id);
                            }}
                            onFocus={() => setSelectedItemId(item.id)}
                            onKeyDown={(e) => handleKeyDownNudge(e, item.id, 'dx')}
                            onChange={(e) =>
                              handleItemOffsetChange(item.id, 'dx', e.target.value)
                            }
                            className={`w-12 text-center py-0.5 rounded text-[11px] font-mono border focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                              currentOffset.dx !== 0
                                ? 'bg-amber-950/40 border-amber-600/60 text-amber-300 font-bold'
                                : 'bg-stone-900 border-stone-800 text-stone-300'
                            }`}
                            title="Arrow keys: ±0.1 mm, Shift + Arrow: ±1.0 mm"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNudgeItem(item.id, 'dx', 0.5);
                            }}
                            className="w-5 h-5 flex items-center justify-center bg-stone-850 hover:bg-stone-700 text-stone-400 rounded text-[10px]"
                            title="+0.5 mm"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* dY control */}
                      <td className="py-1.5 px-2">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNudgeItem(item.id, 'dy', -0.5);
                            }}
                            className="w-5 h-5 flex items-center justify-center bg-stone-850 hover:bg-stone-700 text-stone-400 rounded text-[10px]"
                            title="-0.5 mm"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            step="0.1"
                            value={currentOffset.dy}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedItemId(item.id);
                            }}
                            onFocus={() => setSelectedItemId(item.id)}
                            onKeyDown={(e) => handleKeyDownNudge(e, item.id, 'dy')}
                            onChange={(e) =>
                              handleItemOffsetChange(item.id, 'dy', e.target.value)
                            }
                            className={`w-12 text-center py-0.5 rounded text-[11px] font-mono border focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                              currentOffset.dy !== 0
                                ? 'bg-amber-950/40 border-amber-600/60 text-amber-300 font-bold'
                                : 'bg-stone-900 border-stone-800 text-stone-300'
                            }`}
                            title="Arrow keys: ±0.1 mm, Shift + Arrow: ±1.0 mm"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNudgeItem(item.id, 'dy', 0.5);
                            }}
                            className="w-5 h-5 flex items-center justify-center bg-stone-850 hover:bg-stone-700 text-stone-400 rounded text-[10px]"
                            title="+0.5 mm"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Reset Single Item */}
                      <td className="py-2 px-2 text-right">
                        {isModified && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onResetSingleItem(item.id);
                            }}
                            className="text-[10px] text-stone-500 hover:text-amber-400 underline decoration-dotted cursor-pointer"
                            title="Reset this item to factory default coordinates & size"
                          >
                            Reset
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-[10px] text-stone-400 pt-1">
            <span className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Arrow keys nudge 0.1; Shift + Arrow nudges 1.0 (or 0.5 pt).</span>
            </span>
            <span>{filteredItems.length} items shown</span>
          </div>
        </div>

        {/* 4. SCREEN CALIBRATION (Per-computer, view-only, separate from bill calibration) */}
        <div className="bg-stone-950/60 p-4 rounded-xl border border-stone-800 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-850">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-cyan-500/20 text-cyan-400 rounded-lg">
                <Monitor className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-stone-200 text-xs uppercase tracking-wider">
                  Screen Calibration
                </h3>
                <p className="text-[10px] text-stone-400 font-mono">
                  One-time setup per computer — preview only, never printed
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onResetScreenCalibration}
              className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white border border-stone-700 cursor-pointer transition"
              title="Reset screen calibration to 10.00 cm (1.000x)"
            >
              <RotateCcw className="w-3 h-3 text-cyan-400" />
              <span>Reset screen calibration</span>
            </button>
          </div>

          <p className="text-[11px] text-stone-300 leading-relaxed">
            Hold a physical ruler against the bar below (drawn at CSS{' '}
            <span className="text-cyan-300 font-bold">10 cm</span>) and enter the length you
            actually measure. The preview will scale so 21.5 × 14 cm matches real paper on this
            monitor.
          </p>

          {/* Raw CSS 10 cm calibration bar — never scaled by previewZoom or screenScale */}
          <div className="overflow-x-auto py-2 px-1 bg-stone-900 rounded-lg border border-stone-800">
            <div
              className="relative bg-cyan-500/20 border-2 border-cyan-400 rounded-xs select-none"
              style={{
                width: '10cm',
                minWidth: '10cm',
                height: '1.1cm',
                flex: 'none',
              }}
              aria-label="10 cm screen calibration bar"
            >
              {/* Tick marks every 0.5 cm */}
              {Array.from({ length: 21 }, (_, idx) => {
                const posCm = idx * 0.5;
                const isWhole = idx % 2 === 0;
                return (
                  <div
                    key={`cal-tick-${posCm}`}
                    className="absolute bottom-0 bg-cyan-300"
                    style={{
                      left: `${posCm}cm`,
                      width: '0.5pt',
                      height: isWhole ? '0.35cm' : '0.2cm',
                    }}
                  />
                );
              })}
              {/* Whole cm labels */}
              {Array.from({ length: 11 }, (_, cm) => (
                <span
                  key={`cal-lbl-${cm}`}
                  className="absolute top-0.5 text-[9px] font-mono font-bold text-cyan-200 leading-none"
                  style={{
                    left: `${cm}cm`,
                    transform:
                      cm === 0
                        ? 'translateX(2px)'
                        : cm === 10
                        ? 'translateX(calc(-100% - 2px))'
                        : 'translateX(-50%)',
                  }}
                >
                  {cm}
                </span>
              ))}
              <div className="absolute inset-x-0 bottom-[0.38cm] text-center text-[10px] font-mono font-bold text-cyan-100 pointer-events-none">
                10 cm
              </div>
            </div>
          </div>

          {/* Measured cm input + computed screenScale readout */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-mono text-stone-300">
              <span>Measured length (cm):</span>
              <input
                type="number"
                step="0.05"
                min="2"
                max="30"
                value={measuredInput}
                onFocus={() => setIsMeasuredFocused(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setMeasuredInput(val);
                  const parsed = parseFloat(val);
                  if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 30) {
                    onChangeMeasuredCm(parsed);
                  }
                }}
                onBlur={() => {
                  setIsMeasuredFocused(false);
                  const parsed = parseFloat(measuredInput);
                  if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 30) {
                    onChangeMeasuredCm(parsed);
                  } else {
                    setMeasuredInput(measuredCm.toFixed(2));
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = parseFloat(measuredInput);
                    if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 30) {
                      onChangeMeasuredCm(parsed);
                    }
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                placeholder="10.0"
                className="w-24 text-center py-1.5 px-2 bg-stone-900 border border-cyan-500/50 rounded-lg text-cyan-300 font-mono font-bold text-xs focus:outline-none focus:border-cyan-400"
              />
            </label>

            <div className="flex items-center gap-2 text-[11px] font-mono bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5">
              <span className="text-stone-400">screenScale:</span>
              <span className="text-cyan-300 font-bold">
                {screenScale.toFixed(4)}× (10 / {measuredCm.toFixed(2)})
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2 text-[10px] font-mono text-amber-300/90 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5">
            <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Keep browser zoom at <strong className="text-amber-200">100%</strong> (press{' '}
              <strong className="text-amber-200">Ctrl+0</strong>). Screen calibration is saved on
              this computer separately from bill calibration, is NOT included in Export/Import, and
              is never used when printing or on the Test Sheet.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

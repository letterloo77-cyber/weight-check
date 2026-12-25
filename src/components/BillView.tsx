import React, { useRef } from 'react';
import {
  BILL,
  BillFormData,
  BillItem,
  formatDateDDMMYY,
  formatTime12Hour,
  formatWeight,
  ORIGIN_X_OFFSET_CM,
} from '../layoutConfig';
import { Lock, Unlock, RotateCcw } from 'lucide-react';

export interface ItemOffsets {
  [itemId: string]: {
    dx: number; // in mm
    dy: number; // in mm
    dpt?: number; // per-item font size adjustment in pt (+/-)
  };
}

interface BillViewProps {
  formData: BillFormData;
  globalOffsetX: number; // mm
  globalOffsetY: number; // mm
  originXOffsetCm?: number; // cm
  itemOffsets: ItemOffsets;
  normalFontSizePt?: number;
  titleFontSizePt?: number;
  netFontSizePt?: number;
  fontScalePercent?: number;
  spacingMode?: 'lock' | 'scale';
  showGrid?: boolean; // screen-only grid
  showTestMarks?: boolean; // test sheet ruler and marks
  selectedItemId?: string | null;
  onSelectItem?: (itemId: string | null) => void;
  onUpdateItemOffset?: (
    itemId: string,
    patch: Partial<{ dx: number; dy: number; dpt: number }>
  ) => void;
  onDragEnd?: () => void;
  onResetItem?: (itemId: string) => void;
  onToggleLockItem?: (itemId: string) => void;
  lockedItemIds?: Record<string, boolean>;
  snapToHalfMm?: boolean;
  previewZoom?: number;
  screenScale?: number;
  isProfileLocked?: boolean;
}

export const BillView: React.FC<BillViewProps> = ({
  formData,
  globalOffsetX,
  globalOffsetY,
  originXOffsetCm = ORIGIN_X_OFFSET_CM,
  itemOffsets,
  normalFontSizePt = 12,
  titleFontSizePt = 20,
  netFontSizePt = 15,
  fontScalePercent = 100,
  spacingMode = 'lock',
  showGrid = false,
  showTestMarks = false,
  selectedItemId,
  onSelectItem,
  onUpdateItemOffset,
  onDragEnd,
  onResetItem,
  onToggleLockItem,
  lockedItemIds = {},
  snapToHalfMm = false,
  previewZoom = 1,
  screenScale = 1,
  isProfileLocked = false,
}) => {
  // Drag state refs
  const dragRef = useRef<{
    active: boolean;
    type: 'move' | 'nw' | 'ne' | 'se' | 'sw';
    itemId: string;
    startX: number;
    startY: number;
    startDx: number;
    startDy: number;
    startPt: number;
    basePt: number;
    scaleMultiplier: number;
  } | null>(null);

  // Compute calculated values
  const w1Num = parseFloat(String(formData.w1Wt).replace(/[^0-9.-]/g, ''));
  const w2Num = parseFloat(String(formData.w2Wt).replace(/[^0-9.-]/g, ''));
  const hasValidWeights = !isNaN(w1Num) && !isNaN(w2Num);
  const netWeightNum = hasValidWeights ? w1Num - w2Num : null;

  const getFieldValue = (field?: BillItem['field']): string => {
    if (!field) return '';
    switch (field) {
      case 'customer':
        return (formData.customer || '').toUpperCase();
      case 'product':
        return (formData.product || '').toUpperCase();
      case 'vehicle':
        return (formData.vehicle || '').toUpperCase();
      case 'w1Date':
        return formatDateDDMMYY(formData.w1Date);
      case 'w1Time':
        return formatTime12Hour(formData.w1Time);
      case 'w1Cons':
        return (formData.w1Cons || '').toUpperCase();
      case 'w1Wt':
        return formatWeight(formData.w1Wt);
      case 'w2Date':
        return formatDateDDMMYY(formData.w2Date);
      case 'w2Time':
        return formatTime12Hour(formData.w2Time);
      case 'w2Cons':
        return (formData.w2Cons || '').toUpperCase();
      case 'w2Wt':
        return formatWeight(formData.w2Wt);
      case 'net':
        if (netWeightNum !== null && netWeightNum >= 0) {
          return `${Math.round(netWeightNum)} kg`;
        }
        return '';
      default:
        return '';
    }
  };

  // Helper to start dragging the body of an item
  const handleItemPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    itemId: string,
    currentDx: number,
    currentDy: number
  ) => {
    // Only primary mouse button
    if (e.button !== 0) return;
    onSelectItem?.(itemId);

    if (isProfileLocked || lockedItemIds[itemId]) {
      return; // Locked profile or item cannot be moved
    }

    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);

    dragRef.current = {
      active: true,
      type: 'move',
      itemId,
      startX: e.clientX,
      startY: e.clientY,
      startDx: currentDx,
      startDy: currentDy,
      startPt: 0,
      basePt: 0,
      scaleMultiplier: 1,
    };
  };

  // Helper to start resizing font via corner handles
  const handleHandlePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    itemId: string,
    corner: 'nw' | 'ne' | 'se' | 'sw',
    effectivePt: number,
    basePt: number,
    scaleMultiplier: number
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    if (isProfileLocked || lockedItemIds[itemId]) return;

    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);

    dragRef.current = {
      active: true,
      type: corner,
      itemId,
      startX: e.clientX,
      startY: e.clientY,
      startDx: 0,
      startDy: 0,
      startPt: effectivePt,
      basePt,
      scaleMultiplier,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !dragRef.current.active) return;
    const { type, itemId, startX, startY, startDx, startDy, startPt, basePt, scaleMultiplier } =
      dragRef.current;

    // Convert screen CSS pixels to paper cm using both current view zoom AND screenScale
    // Standard CSS reference: 1 in = 96 px = 2.54 cm
    const CSS_PX_PER_CM = 96 / 2.54;
    const effectiveScale = Math.max(0.05, previewZoom * screenScale);
    const pixelsPerCm = CSS_PX_PER_CM * effectiveScale;

    if (type === 'move') {
      const deltaXmm = ((e.clientX - startX) / pixelsPerCm) * 10;
      const deltaYmm = ((e.clientY - startY) / pixelsPerCm) * 10;
      let newDx = startDx + deltaXmm;
      let newDy = startDy + deltaYmm;

      if (snapToHalfMm) {
        newDx = Math.round(newDx / 0.5) * 0.5;
        newDy = Math.round(newDy / 0.5) * 0.5;
      } else {
        newDx = Math.round(newDx * 10) / 10;
        newDy = Math.round(newDy * 10) / 10;
      }

      onUpdateItemOffset?.(itemId, { dx: newDx, dy: newDy });
    } else {
      // Font corner handle resize
      // In print coordinate system: 1 cm = 28.3465 pt (72 pt / 2.54 cm).
      const ptPerPx = (72 / 2.54) / pixelsPerCm;
      let deltaPt = 0;
      if (type === 'se' || type === 'sw') {
        deltaPt = (e.clientY - startY) * ptPerPx;
      } else {
        deltaPt = -(e.clientY - startY) * ptPerPx;
      }

      const newEffectivePt = Math.max(6, Math.min(40, Math.round((startPt + deltaPt) * 10) / 10));
      const newDpt = Math.round(((newEffectivePt / scaleMultiplier) - basePt) * 10) / 10;
      onUpdateItemOffset?.(itemId, { dpt: newDpt });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current && dragRef.current.active) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (err) {
        // Ignore if pointer capture already released
      }
      dragRef.current = null;
      onDragEnd?.();
    }
  };

  return (
    <div
      id="bill"
      className={`relative select-none ${showTestMarks ? 'test-sheet-mode' : ''}`}
      style={{
        width: '21.5cm',
        height: '14cm',
        minWidth: '21.5cm',
        minHeight: '14cm',
        flex: 'none',
        backgroundColor: 'transparent',
      }}
      onClick={(e) => {
        // Deselect if clicking on empty bill space
        if (e.target === e.currentTarget) {
          onSelectItem?.(null);
        }
      }}
    >
      {/* 1cm Screen-only calibration grid */}
      {showGrid && (
        <div
          className="screen-only absolute inset-0 pointer-events-none z-0"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(20, 110, 220, 0.18) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(20, 110, 220, 0.18) 1px, transparent 1px),
              linear-gradient(to right, rgba(20, 110, 220, 0.35) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(20, 110, 220, 0.35) 1px, transparent 1px)
            `,
            backgroundSize: '0.5cm 0.5cm, 0.5cm 0.5cm, 1cm 1cm, 1cm 1cm',
          }}
        >
          {/* Edge guides */}
          <div className="absolute top-0 left-0 right-0 h-4 border-b border-blue-400/30 flex text-[9px] text-blue-600 font-mono">
            {Array.from({ length: 22 }, (_, i) => (
              <span
                key={`gh-${i}`}
                className="absolute transform -translate-x-1/2"
                style={{ left: `${i}cm` }}
              >
                {i > 0 ? `${i}` : ''}
              </span>
            ))}
          </div>
          <div className="absolute top-0 bottom-0 left-0 w-4 border-r border-blue-400/30 text-[9px] text-blue-600 font-mono">
            {Array.from({ length: 15 }, (_, i) => (
              <span
                key={`gv-${i}`}
                className="absolute transform -translate-y-1/2"
                style={{ top: `${i}cm` }}
              >
                {i > 0 ? `${i}` : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Test sheet ruler ticks and origin cross (Printed during test sheet) */}
      <div className="test-mark absolute inset-0 pointer-events-none z-10">
        {/* Origin (0,0) Cross */}
        <div
          className="absolute"
          style={{
            left: 0,
            top: 0,
            width: '1cm',
            height: '1cm',
          }}
        >
          {/* Horizontal crosshair */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: '0.8cm',
              height: '0.5pt',
              backgroundColor: '#000',
            }}
          />
          {/* Vertical crosshair */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: '0.5pt',
              height: '0.8cm',
              backgroundColor: '#000',
            }}
          />
          <span
            className="absolute text-[8pt] font-mono font-bold"
            style={{ left: '0.15cm', top: '0.15cm' }}
          >
            (0,0)
          </span>
        </div>

        {/* 1cm Ruler ticks along TOP edge (1 to 21 cm) */}
        {Array.from({ length: 21 }, (_, i) => {
          const cm = i + 1;
          return (
            <div
              key={`tick-top-${cm}`}
              className="absolute"
              style={{
                left: `${cm}cm`,
                top: 0,
                lineHeight: 1,
              }}
            >
              <div
                style={{
                  width: '0.5pt',
                  height: cm % 5 === 0 ? '0.4cm' : '0.25cm',
                  backgroundColor: '#000',
                }}
              />
              <span
                className="font-mono text-[7pt] block transform -translate-x-1/2"
                style={{ marginTop: '0.04cm' }}
              >
                {cm}
              </span>
            </div>
          );
        })}

        {/* 1cm Ruler ticks along LEFT edge (1 to 13 cm) */}
        {Array.from({ length: 13 }, (_, i) => {
          const cm = i + 1;
          return (
            <div
              key={`tick-left-${cm}`}
              className="absolute"
              style={{
                left: 0,
                top: `${cm}cm`,
                display: 'flex',
                alignItems: 'center',
                lineHeight: 1,
              }}
            >
              <div
                style={{
                  height: '0.5pt',
                  width: cm % 5 === 0 ? '0.4cm' : '0.25cm',
                  backgroundColor: '#000',
                }}
              />
              <span className="font-mono text-[7pt]" style={{ marginLeft: '0.1cm' }}>
                {cm}
              </span>
            </div>
          );
        })}

        {/* Perforation line indicators */}
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            width: '0.5pt',
            borderRight: '0.5pt dashed #666',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '0.5pt',
            borderBottom: '0.5pt dashed #666',
          }}
        />
      </div>

      {/* Bill Items from layout config */}
      {BILL.map((item) => {
        // Check optional field condition
        if (item.optional === 'echoVehicle' && !formData.echoVehicle) {
          return null;
        }

        const displayText = item.text !== undefined ? item.text : getFieldValue(item.field);
        const itemOffset = itemOffsets[item.id] || { dx: 0, dy: 0, dpt: 0 };
        const totalOffsetXmm = globalOffsetX + itemOffset.dx;
        const totalOffsetYmm = globalOffsetY + itemOffset.dy;

        // Base font size & reference pitch per item classification
        const basePt =
          item.cls === 'title'
            ? titleFontSizePt
            : item.cls === 'net'
            ? netFontSizePt
            : normalFontSizePt;

        const defaultPt = item.cls === 'title' ? 20 : item.cls === 'net' ? 15 : 12;
        const defaultPitchCm = item.cls === 'title' ? 0.5 : item.cls === 'net' ? 0.5 : 0.254;

        // Calculate effective font size: (base + perItemDpt) * scaleMultiplier
        const itemDpt = itemOffset.dpt || 0;
        const scaleMultiplier = (fontScalePercent || 100) / 100;
        const effectivePt = Math.max(4, Math.round((basePt + itemDpt) * scaleMultiplier * 10) / 10);

        // Character spacing calculation
        let letterSpacingStyle = '';
        if (spacingMode === 'scale') {
          const fontRatio = effectivePt / defaultPt;
          const scaledPitchCm = defaultPitchCm * fontRatio;
          letterSpacingStyle = `calc(${scaledPitchCm}cm - 0.6em)`;
        } else {
          letterSpacingStyle = `calc(${defaultPitchCm}cm - 0.6em)`;
        }

        const isRightAlign = item.align === 'right';

        const style: React.CSSProperties = {
          position: 'absolute',
          whiteSpace: 'pre',
          lineHeight: 1,
          fontFamily: '"Courier New", Courier, monospace',
          fontSize: `${effectivePt}pt`,
          fontWeight: item.cls === 'title' || item.cls === 'net' ? 'bold' : 'normal',
          letterSpacing: letterSpacingStyle,
          top: `calc(${item.y}cm - 0.195em + ${totalOffsetYmm}mm)`,
        };

        if (isRightAlign) {
          style.right = `calc(21.5cm - (${item.x + originXOffsetCm}cm + ${totalOffsetXmm}mm))`;
        } else {
          style.left = `calc(${item.x + originXOffsetCm}cm + ${totalOffsetXmm}mm)`;
        }

        const isSelected = selectedItemId === item.id;
        const isLocked = isProfileLocked || !!lockedItemIds[item.id];

        // Absolute coordinates in cm for tooltip readout
        const currentAbsoluteXcm = item.x + originXOffsetCm + totalOffsetXmm / 10;
        const currentAbsoluteYcm = item.y + totalOffsetYmm / 10;

        return (
          <div
            key={item.id}
            id={`item-${item.id}`}
            onPointerDown={(e) => handleItemPointerDown(e, item.id, itemOffset.dx, itemOffset.dy)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={(e) => {
              if (isSelected && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                e.stopPropagation();
                if (isLocked) return;
                const step = e.shiftKey ? 0.1 : 0.5;
                const delta = e.deltaY < 0 ? step : -step;
                const newEffectivePt = Math.max(
                  6,
                  Math.min(40, Math.round((effectivePt + delta) * 10) / 10)
                );
                const newDpt = Math.round(((newEffectivePt / scaleMultiplier) - basePt) * 10) / 10;
                onUpdateItemOffset?.(item.id, { dpt: newDpt });
                onDragEnd?.();
              }
            }}
            className={`item ${item.cls} select-none ${
              isSelected
                ? 'z-20 cursor-move'
                : 'hover:outline-1 hover:outline-dashed hover:outline-blue-400/60 cursor-pointer'
            }`}
            style={{
              ...style,
              cursor: isSelected ? (isLocked ? 'not-allowed' : 'move') : 'pointer',
            }}
          >
            {displayText}

            {/* SCREEN-ONLY: Interactive Selection Box with 8 Handles and Floating Toolbar */}
            {isSelected && (
              <div
                className="screen-only absolute -inset-1 border-2 border-dashed border-amber-500 bg-amber-500/10 pointer-events-none z-30"
                style={{ touchAction: 'none' }}
              >
                {/* Floating Tooltip and Toolbar beside the selection */}
                <div
                  className="screen-only absolute bottom-full mb-1.5 left-0 flex items-center gap-1.5 bg-stone-900/95 text-stone-100 px-2 py-1 rounded-md border border-amber-500/60 shadow-2xl text-[10px] font-mono pointer-events-auto select-none whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="font-bold text-amber-400">
                    X {currentAbsoluteXcm.toFixed(2)} cm, Y {currentAbsoluteYcm.toFixed(2)} cm, {effectivePt.toFixed(1)} pt
                  </span>

                  {isLocked && (
                    <span className="px-1 py-0.2 bg-red-900/60 text-red-300 rounded text-[9px] font-bold">
                      {isProfileLocked ? 'PROFILE LOCKED' : 'LOCKED'}
                    </span>
                  )}

                  {/* Lock / Unlock Toggle Button */}
                  <button
                    type="button"
                    disabled={isProfileLocked}
                    onClick={() => onToggleLockItem?.(item.id)}
                    className={`p-1 rounded transition ${
                      isProfileLocked
                        ? 'opacity-40 cursor-not-allowed text-stone-500'
                        : isLocked
                        ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 cursor-pointer'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800 cursor-pointer'
                    }`}
                    title={
                      isProfileLocked
                        ? 'Unlock the active profile to edit item locks'
                        : isLocked
                        ? 'Unlock item for movement'
                        : 'Lock item to prevent accidental movement'
                    }
                  >
                    {lockedItemIds[item.id] ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                  </button>

                  {/* Reset this item to original defaults */}
                  <button
                    type="button"
                    disabled={isProfileLocked}
                    onClick={() => onResetItem?.(item.id)}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 border border-stone-700 transition ${
                      isProfileLocked
                        ? 'opacity-40 cursor-not-allowed'
                        : 'hover:bg-stone-750 hover:text-amber-300 cursor-pointer'
                    }`}
                    title={
                      isProfileLocked
                        ? 'Unlock the active profile to reset this item'
                        : 'Reset this item to factory BILL default position and font size'
                    }
                  >
                    <RotateCcw className="w-2.5 h-2.5 text-amber-400" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* 8 Resizing / Movement Handles */}
                {/* 4 Corner Handles (Drag to resize font) */}
                <div
                  onPointerDown={(e) =>
                    handleHandlePointerDown(e, item.id, 'nw', effectivePt, basePt, scaleMultiplier)
                  }
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className={`absolute -top-1.5 -left-1.5 w-3 h-3 bg-amber-400 border border-stone-900 rounded-xs shadow-md pointer-events-auto ${
                    isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-nwse-resize'
                  }`}
                  title="Drag corner to resize font size"
                />
                <div
                  onPointerDown={(e) =>
                    handleHandlePointerDown(e, item.id, 'ne', effectivePt, basePt, scaleMultiplier)
                  }
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className={`absolute -top-1.5 -right-1.5 w-3 h-3 bg-amber-400 border border-stone-900 rounded-xs shadow-md pointer-events-auto ${
                    isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-nesw-resize'
                  }`}
                  title="Drag corner to resize font size"
                />
                <div
                  onPointerDown={(e) =>
                    handleHandlePointerDown(e, item.id, 'se', effectivePt, basePt, scaleMultiplier)
                  }
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className={`absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-amber-400 border border-stone-900 rounded-xs shadow-md pointer-events-auto ${
                    isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-nwse-resize'
                  }`}
                  title="Drag corner to resize font size"
                />
                <div
                  onPointerDown={(e) =>
                    handleHandlePointerDown(e, item.id, 'sw', effectivePt, basePt, scaleMultiplier)
                  }
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className={`absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-amber-400 border border-stone-900 rounded-xs shadow-md pointer-events-auto ${
                    isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-nesw-resize'
                  }`}
                  title="Drag corner to resize font size"
                />

                {/* 4 Edge Handles (Inactive / side guides) */}
                <div
                  className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-amber-500/60 border border-stone-900 rounded-xs shadow-sm pointer-events-auto cursor-default"
                  title="Side handle"
                />
                <div
                  className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-amber-500/60 border border-stone-900 rounded-xs shadow-sm pointer-events-auto cursor-default"
                  title="Side handle"
                />
                <div
                  className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-2.5 bg-amber-500/60 border border-stone-900 rounded-xs shadow-sm pointer-events-auto cursor-default"
                  title="Side handle"
                />
                <div
                  className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-2.5 bg-amber-500/60 border border-stone-900 rounded-xs shadow-sm pointer-events-auto cursor-default"
                  title="Side handle"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

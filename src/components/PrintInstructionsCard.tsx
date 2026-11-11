import React, { useState } from 'react';
import { Printer, AlertTriangle, Check, ShieldCheck, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';

interface PrintInstructionsCardProps {
  pageOrientation?: 'landscape' | 'portrait';
  onToggleOrientation?: () => void;
  defaultExpanded?: boolean;
}

export const PrintInstructionsCard: React.FC<PrintInstructionsCardProps> = ({
  pageOrientation = 'landscape',
  onToggleOrientation,
  defaultExpanded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl overflow-hidden text-xs font-mono text-amber-100 shadow-md transition-all">
      {/* Collapsible Header */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="px-4 py-2.5 bg-amber-950/40 hover:bg-amber-950/60 flex items-center justify-between cursor-pointer select-none"
      >
        <div className="flex items-center gap-2.5">
          <Printer className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-bold text-amber-300 text-xs tracking-wide uppercase">
            EPSON LQ-310 Print Dialog Settings
          </span>
          <span className="text-[10px] bg-amber-500/20 text-amber-200 px-2 py-0.5 rounded border border-amber-500/30 font-bold uppercase hidden sm:inline-block">
            {pageOrientation}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onToggleOrientation && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleOrientation();
              }}
              className="text-[10px] px-2 py-0.5 bg-amber-500/20 hover:bg-amber-500 hover:text-stone-950 text-amber-300 border border-amber-500/40 rounded cursor-pointer transition flex items-center gap-1 font-bold"
              title="Switch orientation between Landscape and Portrait"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              <span>{pageOrientation === 'landscape' ? 'Portrait' : 'Landscape'}</span>
            </button>
          )}

          <button
            type="button"
            className="text-stone-400 hover:text-amber-300 p-0.5 rounded"
            aria-label={isExpanded ? 'Collapse instructions' : 'Expand instructions'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="p-4 space-y-3 border-t border-amber-500/20 bg-stone-900/60">
          {/* Exact required note */}
          <div className="p-2.5 bg-stone-900/90 border border-amber-500/30 rounded-lg text-stone-200 text-[11px] leading-relaxed">
            <span className="text-amber-400 font-bold block mb-1">Print Dialog Configuration:</span>
            <span className="select-all font-semibold text-white">
              &quot;In the print dialog choose EPSON LQ-310, paper size 21.5 x 14 cm (custom), margins None, scale 100%, headers/footers off, black & white, Draft or normal quality.&quot;
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[10px] text-stone-300">
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Paper: 21.5 x 14.0 cm</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Layout: <strong className="text-amber-300 uppercase">{pageOrientation}</strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Scale: Exactly 100%</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-emerald-300 font-bold">Headers/Footers: OFF</span>
            </div>
          </div>

          {/* Orientation & Headers Notice */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div className="flex items-start gap-2 p-2 bg-stone-900/80 border border-amber-500/30 rounded-lg text-[10.5px] text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">ORIENTATION SWITCH:</strong>
                If your printout comes out vertically along the sprocket holes, ensure{' '}
                <strong className="text-amber-300">Landscape</strong> is selected in Chrome&apos;s
                print dialog under &quot;Layout&quot;.
              </div>
            </div>

            <div className="flex items-start gap-2 p-2 bg-stone-900/80 border border-stone-700 rounded-lg text-[10.5px] text-stone-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">CLEAN SPROCKET MARGINS:</strong>
                In Chrome print dialog &rarr; <em>More settings</em> &rarr; uncheck{' '}
                <em>&quot;Headers and footers&quot;</em> so no date or title prints on the pin strips.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useCallback } from 'react';
import { Info } from 'lucide-react';

export const MetricCard = ({
  label,
  value,
  icon: Icon,
  description,
  tooltip,
  colorHint,
  tooltipAlign = 'left-0 right-auto',
}) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const [placement, setPlacement] = useState('bottom'); // prefer displaying below
  const [horizontalAlign, setHorizontalAlign] = useState(tooltipAlign);
  const triggerRef = useRef(null);

  // Optional color coding for complexity
  const valueColor =
    colorHint === 'complexity'
      ? value > 10
        ? 'text-rose-400'
        : value > 5
        ? 'text-amber-400'
        : 'text-emerald-400'
      : 'text-white';

  const updateTooltipPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const tooltipWidth = 260;
    const tooltipHeight = 120;

    // Check vertical space: prefer below
    const spaceBelow = window.innerHeight - triggerRect.bottom;
    const spaceAbove = triggerRect.top;

    // Check if inside a scrollable container
    const scrollParent = triggerRef.current.closest('.overflow-y-auto');
    let parentSpaceBelow = spaceBelow;
    let parentSpaceAbove = spaceAbove;
    if (scrollParent) {
      const parentRect = scrollParent.getBoundingClientRect();
      parentSpaceBelow = parentRect.bottom - triggerRect.bottom;
      parentSpaceAbove = triggerRect.top - parentRect.top;
    }

    const availableBelow = Math.min(spaceBelow, parentSpaceBelow);
    const availableAbove = Math.min(spaceAbove, parentSpaceAbove);

    // Prefer below when sufficient space is available, flip to top if constrained below
    if (availableBelow < tooltipHeight + 10 && availableAbove > availableBelow) {
      setPlacement('top');
    } else {
      setPlacement('bottom');
    }

    // Horizontal bounds collision detection
    const spaceRight = window.innerWidth - triggerRect.left;
    if (spaceRight < tooltipWidth + 16) {
      setHorizontalAlign('right-0 left-auto');
    } else if (triggerRect.right < tooltipWidth + 16) {
      setHorizontalAlign('left-0 right-auto');
    } else {
      setHorizontalAlign(tooltipAlign);
    }
  }, [tooltipAlign]);

  const handleOpen = () => {
    updateTooltipPosition();
    setShowTooltip(true);
  };

  const handleClose = () => {
    setShowTooltip(false);
  };

  return (
    <div
      className={`relative p-3 rounded-xl bg-dark-850/80 border border-dark-700/60 hover:border-emerald-500/30 transition-all group ${
        showTooltip ? 'z-40' : 'z-0'
      }`}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {Icon && (
            <Icon className="w-3.5 h-3.5 text-emerald-400/80 group-hover:text-emerald-400 shrink-0" />
          )}
          <span className="text-xs font-medium text-slate-300 group-hover:text-white truncate">
            {label}
          </span>
        </div>
        {tooltip && (
          <button
            ref={triggerRef}
            type="button"
            className="shrink-0 ml-1 p-0.5 rounded text-slate-500 hover:text-emerald-400 focus:text-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 transition-colors cursor-pointer"
            onMouseEnter={handleOpen}
            onMouseLeave={handleClose}
            onFocus={handleOpen}
            onBlur={handleClose}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setShowTooltip(false);
            }}
            aria-label={`Info about ${label}`}
            aria-expanded={showTooltip}
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Tooltip Popover - anchored to card with responsive collision-aware placement */}
      {tooltip && showTooltip && (
        <div
          role="tooltip"
          className={`absolute w-60 sm:w-64 p-3 rounded-xl bg-dark-900 border border-emerald-500/30 shadow-2xl shadow-black/90 z-50 pointer-events-none transition-all ${
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${horizontalAlign}`}
        >
          <div className="flex items-center gap-1.5 font-semibold text-emerald-400 text-xs mb-1">
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{label}</span>
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed font-normal whitespace-normal">
            {tooltip}
          </p>
        </div>
      )}

      {/* Value */}
      <div className={`text-xl font-bold font-mono tracking-tight ${valueColor}`}>
        {value !== null && value !== undefined ? value : '--'}
      </div>

      {/* Description */}
      {description && (
        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
          {description}
        </div>
      )}
    </div>
  );
};

export default MetricCard;

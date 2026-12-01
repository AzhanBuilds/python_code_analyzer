import React, { useState, useMemo } from 'react';
import WarningItem from './WarningItem';
import { AlertCircle, CheckCircle2, Filter } from 'lucide-react';

const SEVERITY_OPTIONS = ['All', 'Critical', 'High', 'Medium', 'Low', 'Info'];

export const WarningsPanel = ({ warnings = [], onNavigate, showWarningDetails = true }) => {
  const [filter, setFilter] = useState('All');
  const count = warnings.length;

  const filtered = useMemo(() => {
    if (filter === 'All') return warnings;
    return warnings.filter(
      (w) => (w.severity || '').toLowerCase() === filter.toLowerCase()
    );
  }, [warnings, filter]);

  // Build severity count map for filter badges
  const severityCounts = useMemo(() => {
    const map = {};
    for (const w of warnings) {
      const s = (w.severity || 'info');
      map[s] = (map[s] || 0) + 1;
    }
    return map;
  }, [warnings]);

  const activeSeverities = SEVERITY_OPTIONS.filter(
    (s) => s === 'All' || severityCounts[s]
  );

  return (
    <div className="space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Warnings
          </h3>
        </div>
        <span
          className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${
            count > 0
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
          }`}
        >
          {count}
        </span>
      </div>

      {count === 0 ? (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>No warnings found. Code conforms to current inspection rules.</span>
        </div>
      ) : (
        <>
          {/* Severity filter tabs — only show when there are multiple severities */}
          {activeSeverities.length > 2 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <Filter className="w-3 h-3 text-slate-500 flex-shrink-0" />
              {activeSeverities.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setFilter(sev)}
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                    filter === sev
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-dark-850 border-dark-700 text-slate-400 hover:text-slate-200 hover:border-dark-600'
                  }`}
                >
                  {sev}
                  {sev !== 'All' && severityCounts[sev] && (
                    <span className="ml-1 opacity-70">{severityCounts[sev]}</span>
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="text-[11px] text-slate-400 text-center py-4">
                No {filter} warnings found.
              </div>
            ) : (
              filtered.map((w, index) => (
                <WarningItem
                  key={`${w.code}-${w.line}-${index}`}
                  warning={w}
                  onNavigate={onNavigate}
                  showDetails={showWarningDetails}
                />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default WarningsPanel;

import React from 'react';
import { Play, ScanSearch, Loader2 } from 'lucide-react';

export const EmptyState = ({ onAnalyze, loading = false, isCodeEmpty = false }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-xl bg-dark-900/60 border border-dark-700/60 space-y-4">
      <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
        <ScanSearch className="w-8 h-8 text-emerald-400" />
      </div>
      <div className="space-y-1.5">
        <h4 className="text-base font-semibold text-white">Ready for Analysis</h4>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed">
          Click Analyze Code to inspect your Python code, evaluate code quality, and receive actionable improvement suggestions.
        </p>
      </div>

      {onAnalyze && (
        <button
          onClick={onAnalyze}
          disabled={loading || isCodeEmpty}
          title={isCodeEmpty ? 'Enter Python code to analyze' : 'Analyze Python code'}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white transition-all shadow-md shadow-emerald-950/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-100" />
              <span>Analyzing Code...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Analyze Code Now</span>
            </>
          )}
        </button>
      )}
    </div>
  );
};

export default EmptyState;

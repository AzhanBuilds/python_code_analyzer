import React from 'react';
import { Lightbulb, CheckCircle2, ArrowUpRight } from 'lucide-react';

// Rule-level categories for context badges
const RULE_CATEGORY = {
  'bare-except':              { label: 'Error Handling', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  'unused-import':            { label: 'Clean Code',     color: 'text-sky-400 bg-sky-500/10 border-sky-500/20' },
  'print-usage':              { label: 'Logging',        color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
  'missing-function-docstring':{ label: 'Docs',          color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' },
  'missing-class-docstring':  { label: 'Docs',           color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' },
  'function-too-long':        { label: 'Refactor',       color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
  'line-too-long':            { label: 'Style',          color: 'text-slate-400 bg-slate-500/10 border-slate-500/20' },
  'high-complexity':          { label: 'Complexity',     color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  'todo-comment':             { label: 'TODO',           color: 'text-sky-400 bg-sky-500/10 border-sky-500/20' },
  'fixme-comment':            { label: 'FIXME',          color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
  'syntax-error':             { label: 'Syntax',         color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
};

export const SuggestionsPanel = ({ suggestions = [], onNavigate }) => {
  const count = suggestions.length;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Suggestions
          </h3>
        </div>
        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-dark-800 text-slate-300 border border-dark-700">
          {count}
        </span>
      </div>

      {count === 0 ? (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-dark-850/60 border border-dark-700/60 text-slate-400 text-xs">
          <CheckCircle2 className="w-4 h-4 text-slate-500 flex-shrink-0" />
          <span>No suggestions available.</span>
        </div>
      ) : (
        <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
          {suggestions.map((s, idx) => {
            const ruleId = s.rule_id || s.code;
            const cat = RULE_CATEGORY[ruleId];
            return (
              <div
                key={`${s.code}-${s.line}-${idx}`}
                onClick={() => onNavigate && s.line && onNavigate(s.line)}
                className="p-3 rounded-lg bg-dark-850/90 border border-dark-700/70 hover:border-emerald-500/40 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {s.line && (
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-dark-900 border border-dark-700 text-slate-300 group-hover:text-emerald-300 transition-colors">
                        LINE {s.line}
                      </span>
                    )}
                    {cat && (
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${cat.color}`}>
                        {cat.label}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-slate-500">
                      {ruleId}
                    </span>
                  </div>
                  {s.line && (
                    <span className="text-[10px] text-slate-400 group-hover:text-emerald-400 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      <span>Jump</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-300 leading-relaxed">
                  {s.message}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SuggestionsPanel;

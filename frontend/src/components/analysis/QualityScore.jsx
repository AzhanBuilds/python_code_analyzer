import React, { useState } from 'react';
import { getScoreColor } from '../../utils/formatAnalysis';
import { Award, ChevronDown, ChevronUp, AlertTriangle, Info } from 'lucide-react';

// Penalty definitions matching backend QualityScorer
const PENALTY_MAP = {
  critical: 20,
  high: 10,
  medium: 5,
  low: 2,
  info: 0,
};

const SEVERITY_STYLES = {
  critical: { text: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/20' },
  high:     { text: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
  medium:   { text: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' },
  low:      { text: 'text-sky-400', bg: 'bg-sky-500/10', border: 'border-sky-500/20' },
  info:     { text: 'text-slate-400', bg: 'bg-slate-500/10', border: 'border-slate-500/20' },
};

function buildBreakdown(warnings) {
  if (!warnings || warnings.length === 0) return null;

  // Deduplicate by (rule_id, line, severity) — same logic as backend
  const seen = new Set();
  const groups = {};
  let totalDeducted = 0;

  for (const w of warnings) {
    const ruleId = w.rule_id || w.code || 'unknown';
    const line = w.line || 0;
    const sev = (w.severity || 'info').toLowerCase();
    const key = `${ruleId}||${line}||${sev}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const penalty = PENALTY_MAP[sev] ?? 0;
    totalDeducted += penalty;
    if (!groups[sev]) groups[sev] = { count: 0, penalty: 0 };
    groups[sev].count += 1;
    groups[sev].penalty += penalty;
  }

  return { groups, totalDeducted };
}

export const QualityScore = ({ score, status, warnings = [] }) => {
  const [expanded, setExpanded] = useState(false);

  const isSyntaxError = status === 'syntax_error' || score === null;
  const color = getScoreColor(isSyntaxError ? null : score);

  // SVG circular gauge properties
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const validScore = score !== null && score !== undefined ? Math.max(0, Math.min(100, score)) : 0;
  const strokeDashoffset = isSyntaxError
    ? circumference
    : circumference - (validScore / 100) * circumference;

  const breakdown = !isSyntaxError ? buildBreakdown(warnings) : null;
  const severityOrder = ['critical', 'high', 'medium', 'low', 'info'];

  return (
    <div className={`rounded-xl border ${color.border} ${color.bg} transition-all`}>
      {/* Main score area */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Award className={`w-4 h-4 ${color.text}`} />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Quality Score
            </span>
          </div>
          <span
            className={`text-xs font-mono font-medium px-2.5 py-0.5 rounded-full border ${color.border} ${color.text} bg-dark-900/60`}
          >
            {color.label}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          {/* Score Numbers */}
          <div>
            {isSyntaxError ? (
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-400 font-mono">--</span>
                <span className="text-xs text-slate-400 font-mono">/ 100</span>
              </div>
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className={`text-4xl font-extrabold font-mono tracking-tight ${color.text}`}>
                  {score}
                </span>
                <span className="text-sm font-semibold text-slate-400 font-mono">/ 100</span>
              </div>
            )}

            <p className="text-xs text-slate-400 mt-1 max-w-[260px]">
              {isSyntaxError
                ? 'Syntax error detected. Fix code syntax to compute structural score.'
                : score >= 90
                ? 'Exceptional code quality with few or zero static findings.'
                : score >= 75
                ? 'Clean code with minor suggestions or style improvements.'
                : score >= 60
                ? 'Multiple warnings or complexity flags detected.'
                : 'Significant issues or code defects requiring refactoring.'}
            </p>

            {/* Toggle breakdown button */}
            {!isSyntaxError && breakdown && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className={`mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                  expanded
                    ? `${color.border} ${color.text} bg-dark-900/40`
                    : 'border-dark-700 text-slate-400 hover:text-slate-200 bg-dark-850/60 hover:border-dark-600'
                }`}
              >
                {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                <span>{expanded ? 'Hide Breakdown' : 'Score Breakdown'}</span>
              </button>
            )}
          </div>

          {/* Circular Gauge */}
          <div className="relative w-20 h-20 flex-shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 96 96">
              <circle
                cx="48"
                cy="48"
                r={radius}
                className="text-dark-800"
                strokeWidth="7"
                stroke="currentColor"
                fill="transparent"
              />
              <circle
                cx="48"
                cy="48"
                r={radius}
                stroke={color.stroke}
                strokeWidth="7"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
              <span className={`text-xs font-bold ${color.text}`}>
                {isSyntaxError ? 'N/A' : `${score}%`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Breakdown panel */}
      {!isSyntaxError && expanded && breakdown && (
        <div className="border-t border-dark-700/60 px-4 py-3 space-y-3">
          {/* How it works note */}
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-dark-850/60 border border-dark-700/60">
            <Info className="w-3.5 h-3.5 text-slate-500 flex-shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Score starts at <span className="text-white font-semibold">100</span> and deducts points per unique finding:
              Critical −20, High −10, Medium −5, Low −2.
              Deductions are capped at 0.
            </p>
          </div>

          {/* Per-severity rows */}
          <div className="space-y-1.5">
            {severityOrder
              .filter((sev) => breakdown.groups[sev])
              .map((sev) => {
                const g = breakdown.groups[sev];
                const style = SEVERITY_STYLES[sev] || SEVERITY_STYLES.info;
                const penalty = PENALTY_MAP[sev] ?? 0;
                return (
                  <div
                    key={sev}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg border ${style.bg} ${style.border}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase ${style.text}`}>{sev}</span>
                      <span className="text-[11px] text-slate-400">
                        {g.count} {g.count === 1 ? 'finding' : 'findings'}
                        {penalty > 0 && (
                          <span className="text-slate-500"> × −{penalty} each</span>
                        )}
                      </span>
                    </div>
                    <span className={`text-xs font-mono font-semibold ${style.text}`}>
                      {g.penalty > 0 ? `−${g.penalty}` : '—'}
                    </span>
                  </div>
                );
              })}
          </div>

          {/* Totals row */}
          <div className="flex items-center justify-between pt-2 border-t border-dark-700/60">
            <span className="text-[11px] text-slate-400 font-semibold">
              Base score 100 − {breakdown.totalDeducted} deducted
            </span>
            <span className={`text-sm font-bold font-mono ${color.text}`}>
              = {score} / 100
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default QualityScore;

import React from 'react';
import { Code2, FolderOpen, Trash2, Loader2 } from 'lucide-react';

export const formatHistoryDate = (isoString) => {
  if (!isoString) return 'Unknown date';
  try {
    const d = new Date(isoString);
    const day = d.getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12;
    hours = hours ? hours.toString().padStart(2, '0') : '12';
    return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
  } catch {
    return isoString;
  }
};

export const HistoryCard = ({ item, onLoad, onDelete, isLoading, isDrawer = false }) => {
  const score = item.quality_score;
  const rating = item.quality_rating || (score >= 85 ? 'Excellent' : score >= 65 ? 'Good' : 'Needs Work');

  const getScoreColor = (val) => {
    if (val === null || val === undefined) return 'text-slate-400';
    if (val >= 85) return 'text-emerald-600 dark:text-emerald-400';
    if (val >= 65) return 'text-amber-500 dark:text-amber-400';
    return 'text-rose-500 dark:text-rose-400';
  };

  const isValid = item.status === 'success' || item.quality_score !== null;
  const lineCount = item.metrics?.total_lines ?? 0;

  const warningCount = item.summary?.warning_count ?? (item.findings?.warnings?.length ?? 0);
  const suggestionCount = item.summary?.suggestion_count ?? (item.findings?.suggestions?.length ?? 0);
  const todoCount = item.summary?.todo_count ?? (item.findings?.todos?.length ?? 0);
  const fixmeCount = item.summary?.fixme_count ?? (item.findings?.fixmes?.length ?? 0);
  const todoFixmeCount = todoCount + fixmeCount;

  if (isDrawer) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-dark-750 bg-white dark:bg-dark-850 p-4 shadow-sm transition-all hover:shadow-md hover:border-slate-300 dark:hover:border-dark-600">
        {/* Top Section */}
        <div className="flex items-start justify-between gap-3">
          {/* Left: Icon, Filename & Date */}
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 text-slate-800 dark:text-slate-200 shrink-0">
              <Code2 className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate font-sans">
                {item.filename || 'untitled.py'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-sans">
                {formatHistoryDate(item.created_at)}
              </p>
            </div>
          </div>

          {/* Right: Quality Score & Rating */}
          <div className="text-right shrink-0">
            <div className={`text-lg sm:text-xl font-bold font-sans tracking-tight leading-none ${getScoreColor(score)}`}>
              {score !== null && score !== undefined ? `${score}/100` : 'N/A'}
            </div>
            {rating && (
              <div className={`text-[11px] font-semibold mt-1 font-sans ${getScoreColor(score)}`}>
                {rating}
              </div>
            )}
          </div>
        </div>

        {/* Drawer View: strictly valid ast, lines, warning, Suggestions, TODO / FIXME in ONE line */}
        <div className="flex items-center gap-1 sm:gap-1.5 mt-3 flex-wrap">
          {isValid ? (
            <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 text-[10px] sm:text-[11px] px-2 py-0.5">
              Valid AST
            </span>
          ) : (
            <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40 text-[10px] sm:text-[11px] px-2 py-0.5">
              Syntax Error
            </span>
          )}

          <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full font-medium bg-slate-100 dark:bg-dark-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-dark-700 text-[10px] sm:text-[11px] px-2 py-0.5">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </span>

          <span
            className={`inline-flex items-center whitespace-nowrap shrink-0 rounded-full font-medium border text-[10px] sm:text-[11px] px-2 py-0.5 ${
              warningCount > 0
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/40'
                : 'bg-slate-100 dark:bg-dark-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-dark-700'
            }`}
          >
            {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
          </span>

          <span
            className={`inline-flex items-center whitespace-nowrap shrink-0 rounded-full font-medium border text-[10px] sm:text-[11px] px-2 py-0.5 ${
              suggestionCount > 0
                ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800/40'
                : 'bg-slate-100 dark:bg-dark-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-dark-700'
            }`}
          >
            {suggestionCount} {suggestionCount === 1 ? 'suggestion' : 'suggestions'}
          </span>

          <span
            className={`inline-flex items-center whitespace-nowrap shrink-0 rounded-full font-medium border text-[10px] sm:text-[11px] px-2 py-0.5 ${
              todoFixmeCount > 0
                ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800/40'
                : 'bg-slate-100 dark:bg-dark-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-dark-700'
            }`}
          >
            {todoFixmeCount} TODO / FIXME
          </span>
        </div>

        {/* Divider */}
        <hr className="my-3.5 border-slate-200 dark:border-dark-750" />

        {/* Bottom Actions Row */}
        <div className="flex items-center justify-end gap-3 text-sm">
          <button
            onClick={() => onLoad(item)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            ) : (
              <FolderOpen className="w-4 h-4" />
            )}
            <span>Load in Editor</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(item)}
            disabled={isLoading}
            title="Delete analysis record"
            aria-label="Delete analysis"
            className="p-1 rounded text-slate-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Full Page View for HistoryPage
  return (
    <div
      className="rounded-2xl border border-slate-200 dark:border-dark-750 bg-white dark:bg-dark-850 p-4 sm:p-4.5 shadow-sm transition-all hover:shadow-md hover:border-slate-300 dark:hover:border-dark-600 flex flex-col sm:flex-row sm:items-start justify-between gap-3.5 sm:gap-4"
    >
      {/* Left: Filename, timestamp, and 5 key metric badges */}
      <div className="min-w-0 flex-1">
        {/* Filename & Timestamp */}
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 text-slate-800 dark:text-slate-200 shrink-0">
            <Code2 className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate font-sans">
              {item.filename || 'untitled.py'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-sans">
              {formatHistoryDate(item.created_at)}
            </p>
          </div>
        </div>

        {/* Badges / 5 Key Metrics Row */}
        <div className="flex items-center gap-x-2.5 sm:gap-x-3 gap-y-2 mt-2.5 sm:mt-3 flex-wrap">
          {/* 1. Status: Valid AST / Syntax Error */}
          {isValid ? (
            <span className="inline-flex items-center whitespace-nowrap px-3 py-[5px] rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
              Valid AST
            </span>
          ) : (
            <span className="inline-flex items-center whitespace-nowrap px-3 py-[5px] rounded-full text-xs font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40">
              Syntax Error
            </span>
          )}

          {/* 2. Total Lines */}
          <span className="inline-flex items-center whitespace-nowrap px-3 py-[5px] rounded-full text-xs font-medium bg-slate-100 dark:bg-dark-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-dark-700">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </span>

          {/* 3. Warnings */}
          <span
            className={`inline-flex items-center whitespace-nowrap px-3 py-[5px] rounded-full text-xs font-medium border ${
              warningCount > 0
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/40'
                : 'bg-slate-100 dark:bg-dark-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-dark-700'
            }`}
          >
            {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
          </span>

          {/* 4. Suggestions */}
          <span
            className={`inline-flex items-center whitespace-nowrap px-3 py-[5px] rounded-full text-xs font-medium border ${
              suggestionCount > 0
                ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800/40'
                : 'bg-slate-100 dark:bg-dark-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-dark-700'
            }`}
          >
            {suggestionCount} {suggestionCount === 1 ? 'suggestion' : 'suggestions'}
          </span>

          {/* 5. TODO / FIXME */}
          <span
            className={`inline-flex items-center whitespace-nowrap px-3 py-[5px] rounded-full text-xs font-medium border ${
              todoFixmeCount > 0
                ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800/40'
                : 'bg-slate-100 dark:bg-dark-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-dark-700'
            }`}
          >
            {todoFixmeCount} TODO / FIXME
          </span>
        </div>
      </div>

      {/* Right: Quality Score, Rating, and Actions beneath */}
      <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2.5 shrink-0 pt-2.5 sm:pt-0 border-t border-slate-100 dark:border-dark-800/80 sm:border-t-0">
        <div className="text-left sm:text-right">
          <div className={`text-lg sm:text-xl font-bold font-sans tracking-tight leading-none ${getScoreColor(score)}`}>
            {score !== null && score !== undefined ? `${score}/100` : 'N/A'}
          </div>
          {rating && (
            <div className={`text-[11px] font-semibold mt-1 font-sans ${getScoreColor(score)}`}>
              {rating}
            </div>
          )}
        </div>

        {/* Actions row directly beneath rating */}
        <div className="flex items-center gap-2 sm:mt-2.5">
          <button
            type="button"
            onClick={() => onLoad(item)}
            disabled={isLoading}
            aria-label={`Load ${item.filename || 'untitled.py'} in Editor`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-dark-850 transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            ) : (
              <FolderOpen className="w-4 h-4 text-emerald-500/80" />
            )}
            <span>Load in Editor</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(item)}
            disabled={isLoading}
            title="Delete analysis"
            aria-label="Delete analysis"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-dark-850 transition-all cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default HistoryCard;

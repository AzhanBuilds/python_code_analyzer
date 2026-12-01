import React from 'react';
import { Play, RotateCcw, FileCode, Loader2, History, Upload } from 'lucide-react';

export const EditorToolbar = ({
  onAnalyze,
  onClear,
  onLoadExample,
  onUploadClick,
  onOpenHistory,
  loading,
  isUploading,
  isCodeEmpty,
  lineCount,
  charCount,
  filename,
}) => {
  const isAnalyzeDisabled = Boolean(loading || isUploading || isCodeEmpty);

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 bg-dark-850 border-b border-dark-700/80">
      <button
        onClick={onAnalyze}
        disabled={isAnalyzeDisabled}
        title={isCodeEmpty ? 'Enter Python code to analyze' : 'Analyze Python code'}
        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white transition-all shadow-md shadow-emerald-950/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-100" />
            <span>Analyzing Code...</span>
          </>
        ) : (
          <>
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Analyze Code</span>
          </>
        )}
      </button>

      <button
        onClick={() => onLoadExample('advanced')}
        disabled={loading || isUploading}
        className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-dark-800 hover:bg-dark-700 active:scale-95 text-slate-300 hover:text-white border border-dark-600/80 transition-all disabled:opacity-50 cursor-pointer"
      >
        <FileCode className="w-3.5 h-3.5 text-emerald-400" />
        <span>Load Example</span>
      </button>

      {onUploadClick && (
        <button
          onClick={onUploadClick}
          disabled={loading || isUploading}
          title="Upload a Python file (.py) from your computer"
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-dark-800 hover:bg-dark-700 hover:border-emerald-500/50 hover:text-emerald-300 active:scale-95 text-slate-300 border border-dark-600/80 transition-all disabled:opacity-50 cursor-pointer group"
        >
          {isUploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
          ) : (
            <Upload className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
          )}
          <span>Upload .py</span>
        </button>
      )}

      {onOpenHistory && (
        <button
          onClick={onOpenHistory}
          disabled={loading || isUploading}
          title="View past analysis history"
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-dark-800 hover:bg-dark-700 active:scale-95 text-slate-300 hover:text-emerald-400 border border-dark-600/80 transition-all disabled:opacity-50 cursor-pointer"
        >
          <History className="w-3.5 h-3.5 text-emerald-400" />
          <span>History</span>
        </button>
      )}

      <button
        onClick={onClear}
        disabled={loading || isUploading}
        className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-dark-800 hover:bg-rose-950/40 hover:text-rose-300 active:scale-95 text-slate-400 border border-dark-600/80 hover:border-rose-900/50 transition-all disabled:opacity-50 cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Clear</span>
      </button>
    </div>
  );
};

export default EditorToolbar;

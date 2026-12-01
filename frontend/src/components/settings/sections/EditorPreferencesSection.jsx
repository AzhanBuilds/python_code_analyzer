import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Sliders, RotateCcw, Save, Loader2, AlertCircle, FileCode, Eye, AlertTriangle, X } from 'lucide-react';
import { usePreferences, DEFAULT_EDITOR_PREFERENCES } from '../../../context/PreferencesContext';

export const EditorPreferencesSection = ({ onToast }) => {
  const { editor, updateEditor, resetEditorDefaults, savePreferences, isSaving } = usePreferences();

  // Local draft state initialized with current preferences
  const [fontSize, setFontSize] = useState(editor.fontSize || 13);
  const [tabSize, setTabSize] = useState(editor.tabSize || 4);
  const [wordWrap, setWordWrap] = useState(editor.wordWrap || 'on');
  const [lineNumbers, setLineNumbers] = useState(editor.lineNumbers || 'on');
  const [minimap, setMinimap] = useState(!!editor.minimap);
  const [automaticLayout, setAutomaticLayout] = useState(editor.automaticLayout !== false);

  const [error, setError] = useState(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Prevent background scrolling while modal is open
  useEffect(() => {
    if (!isResetModalOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isResetModalOpen]);

  useEffect(() => {
    if (editor) {
      if (editor.fontSize) setFontSize(editor.fontSize);
      if (editor.tabSize) setTabSize(editor.tabSize);
      if (editor.wordWrap) setWordWrap(editor.wordWrap);
      if (editor.lineNumbers) setLineNumbers(editor.lineNumbers);
      if (editor.minimap !== undefined) setMinimap(!!editor.minimap);
      if (editor.automaticLayout !== undefined) setAutomaticLayout(editor.automaticLayout !== false);
    }
  }, [editor]);

  // Sync draft changes immediately to global state for live preview
  const handleFontSizeChange = (val) => {
    const num = Math.max(12, Math.min(20, parseInt(val, 10) || 13));
    setFontSize(num);
    updateEditor({ fontSize: num });
  };

  const handleTabSizeChange = (val) => {
    setTabSize(val);
    updateEditor({ tabSize: val });
  };

  const handleWordWrapToggle = () => {
    const next = wordWrap === 'on' ? 'off' : 'on';
    setWordWrap(next);
    updateEditor({ wordWrap: next });
  };

  const handleLineNumbersToggle = () => {
    const next = lineNumbers === 'on' ? 'off' : 'on';
    setLineNumbers(next);
    updateEditor({ lineNumbers: next });
  };

  const handleMinimapToggle = () => {
    const next = !minimap;
    setMinimap(next);
    updateEditor({ minimap: next });
  };

  const handleAutoLayoutToggle = () => {
    const next = !automaticLayout;
    setAutomaticLayout(next);
    updateEditor({ automaticLayout: next });
  };

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      setFontSize(DEFAULT_EDITOR_PREFERENCES.fontSize);
      setTabSize(DEFAULT_EDITOR_PREFERENCES.tabSize);
      setWordWrap(DEFAULT_EDITOR_PREFERENCES.wordWrap);
      setLineNumbers(DEFAULT_EDITOR_PREFERENCES.lineNumbers);
      setMinimap(DEFAULT_EDITOR_PREFERENCES.minimap);
      setAutomaticLayout(DEFAULT_EDITOR_PREFERENCES.automaticLayout);

      await resetEditorDefaults();
      setIsResetModalOpen(false);
      if (onToast) onToast('Editor preferences reset to default values.', 'success');
    } catch (err) {
      if (onToast) onToast('Failed to reset editor preferences.', 'error');
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetClick = () => {
    setIsResetModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);

    const payload = {
      editor: {
        fontSize,
        tabSize,
        wordWrap,
        lineNumbers,
        minimap,
        automaticLayout,
      },
    };

    const res = await savePreferences(payload);
    if (res.success) {
      if (onToast) onToast('Editor preferences saved successfully!', 'success');
    } else {
      setError(res.error || 'Failed to save editor preferences.');
      if (onToast) onToast(res.error || 'Failed to save editor preferences.', 'error');
    }
  };

  // Sample python code for preview
  const previewCode = [
    '# Live Python Code Editor Preview',
    'def calculate_cyclomatic_complexity(ast_tree):',
    `${' '.repeat(tabSize)}complexity = 1`,
    `${' '.repeat(tabSize)}for node in ast.walk(ast_tree):`,
    `${' '.repeat(tabSize * 2)}if isinstance(node, (ast.If, ast.While, ast.For)):`,
    `${' '.repeat(tabSize * 3)}complexity += 1`,
    `${' '.repeat(tabSize)}return {"complexity": complexity}`,
  ];

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-5 border-b border-dark-800 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Editor Preferences
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize your code editor's appearance, formatting, and behavior.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetClick}
          disabled={isSaving || isResetting}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-dark-850 hover:bg-dark-800 text-slate-300 hover:text-white border border-dark-700/80 text-xs font-mono transition-all cursor-pointer shadow-sm disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
          <span>Reset to Defaults</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Preferences Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Control 1: Font Size (12-20px) */}
        <div className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-mono font-medium text-slate-200 block">Editor Font Size</span>
              <span className="text-[11px] text-slate-400">Adjust the text size in the code editor.</span>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-dark-900 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold">
              {fontSize} px
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleFontSizeChange(fontSize - 1)}
              disabled={fontSize <= 12}
              className="w-7 h-7 rounded-lg bg-dark-800 hover:bg-dark-750 text-slate-300 hover:text-white border border-dark-700 disabled:opacity-30 font-mono text-sm flex items-center justify-center transition-all cursor-pointer"
            >
              -
            </button>
            <input
              type="range"
              min="12"
              max="20"
              step="1"
              value={fontSize}
              onChange={(e) => handleFontSizeChange(e.target.value)}
              aria-label="Editor Font Size slider"
              className="flex-1 accent-emerald-500 cursor-pointer h-1.5 bg-dark-700 rounded-lg"
            />
            <button
              type="button"
              onClick={() => handleFontSizeChange(fontSize + 1)}
              disabled={fontSize >= 20}
              className="w-7 h-7 rounded-lg bg-dark-800 hover:bg-dark-750 text-slate-300 hover:text-white border border-dark-700 disabled:opacity-30 font-mono text-sm flex items-center justify-center transition-all cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        {/* Control 2: Tab Size (2 or 4 spaces) */}
        <div className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-mono font-medium text-slate-200 block">Tab Indentation</span>
              <span className="text-[11px] text-slate-400">Set the number of spaces used for indentation.</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { spaces: 2, title: '2 Spaces', subtitle: 'Compact' },
              { spaces: 4, title: '4 Spaces', subtitle: 'PEP 8 Recommended' },
            ].map((opt) => (
              <button
                key={opt.spaces}
                type="button"
                onClick={() => handleTabSizeChange(opt.spaces)}
                aria-pressed={tabSize === opt.spaces}
                className={`py-2 px-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-center ${
                  tabSize === opt.spaces
                    ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-400 shadow-sm ring-1 ring-emerald-500/30'
                    : 'bg-dark-800/80 border-dark-700 text-slate-400 hover:text-white hover:bg-dark-800'
                }`}
              >
                <span className={`text-xs font-mono font-semibold ${tabSize === opt.spaces ? 'text-emerald-400' : 'text-slate-200'}`}>
                  {opt.title}
                </span>
                <span className={`text-[10px] font-sans truncate ${tabSize === opt.spaces ? 'text-emerald-300/80' : 'text-slate-400'}`}>
                  {opt.subtitle}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Control 3: Word Wrap */}
        <div className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-medium text-slate-200 block">Word Wrap</span>
            <span className="text-[11px] text-slate-400">Wrap long lines to fit the editor width.</span>
          </div>

          <button
            type="button"
            onClick={handleWordWrapToggle}
            role="switch"
            aria-checked={wordWrap === 'on'}
            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              wordWrap === 'on' ? 'bg-emerald-600' : 'bg-dark-700'
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform shadow-sm absolute top-1 ${
                wordWrap === 'on' ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Control 4: Line Numbers */}
        <div className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-medium text-slate-200 block">Line Numbers</span>
            <span className="text-[11px] text-slate-400">Show line numbers beside your code.</span>
          </div>

          <button
            type="button"
            onClick={handleLineNumbersToggle}
            role="switch"
            aria-checked={lineNumbers === 'on'}
            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              lineNumbers === 'on' ? 'bg-emerald-600' : 'bg-dark-700'
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform shadow-sm absolute top-1 ${
                lineNumbers === 'on' ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Control 5: Minimap */}
        <div className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-medium text-slate-200 block">Code Minimap</span>
            <span className="text-[11px] text-slate-400">Display a compact overview of your code.</span>
          </div>

          <button
            type="button"
            onClick={handleMinimapToggle}
            role="switch"
            aria-checked={minimap}
            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              minimap ? 'bg-emerald-600' : 'bg-dark-700'
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform shadow-sm absolute top-1 ${
                minimap ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Control 6: Automatic Layout */}
        <div className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-medium text-slate-200 block">Automatic Layout</span>
            <span className="text-[11px] text-slate-400">Automatically resize the editor to fit its container.</span>
          </div>

          <button
            type="button"
            onClick={handleAutoLayoutToggle}
            role="switch"
            aria-checked={automaticLayout}
            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              automaticLayout ? 'bg-emerald-600' : 'bg-dark-700'
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform shadow-sm absolute top-1 ${
                automaticLayout ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Live Interactive Code Preview Window */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
          <span className="flex items-center gap-1.5 font-semibold text-slate-300">
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
            <span>Real-time Editor Rendering Preview</span>
          </span>
          <span>Font: {fontSize}px • Tab: {tabSize}sp • Wrap: {wordWrap} • Lines: {lineNumbers}</span>
        </div>

        <div className="p-4 rounded-xl code-preview-window bg-[#202832] border border-dark-700/80 overflow-x-auto shadow-inner">
          <div
            style={{ fontSize: `${fontSize}px` }}
            className={`font-mono text-[#D9E4EC] leading-relaxed ${wordWrap === 'on' ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}`}
          >
            {/* Line 1: Comment */}
            <div className="flex">
              {lineNumbers === 'on' && (
                <span className="w-8 select-none code-linenum text-[#94A3B8] font-mono text-right pr-3 shrink-0">
                  1
                </span>
              )}
              <span className="code-comment text-[#94A3B8] italic">
                # Live Python Code Editor Preview
              </span>
            </div>

            {/* Line 2: def calculate_cyclomatic_complexity(ast_tree): */}
            <div className="flex">
              {lineNumbers === 'on' && (
                <span className="w-8 select-none code-linenum text-[#94A3B8] font-mono text-right pr-3 shrink-0">
                  2
                </span>
              )}
              <span className="code-default text-[#D9E4EC]">
                <span className="code-keyword text-[#C4B5FD] font-semibold">def </span>
                <span className="code-func text-[#8DD9C8]">calculate_cyclomatic_complexity</span>
                <span>(ast_tree):</span>
              </span>
            </div>

            {/* Line 3: complexity = 1 */}
            <div className="flex">
              {lineNumbers === 'on' && (
                <span className="w-8 select-none code-linenum text-[#94A3B8] font-mono text-right pr-3 shrink-0">
                  3
                </span>
              )}
              <span className="code-default text-[#D9E4EC]">
                {' '.repeat(tabSize)}
                <span>complexity = </span>
                <span className="code-number text-[#F2C879]">1</span>
              </span>
            </div>

            {/* Line 4: for node in ast.walk(ast_tree): */}
            <div className="flex">
              {lineNumbers === 'on' && (
                <span className="w-8 select-none code-linenum text-[#94A3B8] font-mono text-right pr-3 shrink-0">
                  4
                </span>
              )}
              <span className="code-default text-[#D9E4EC]">
                {' '.repeat(tabSize)}
                <span className="code-keyword text-[#C4B5FD] font-semibold">for </span>
                <span>node </span>
                <span className="code-keyword text-[#C4B5FD] font-semibold">in </span>
                <span>ast.walk(ast_tree):</span>
              </span>
            </div>

            {/* Line 5: if isinstance(node, (ast.If, ast.While, ast.For)): */}
            <div className="flex">
              {lineNumbers === 'on' && (
                <span className="w-8 select-none code-linenum text-[#94A3B8] font-mono text-right pr-3 shrink-0">
                  5
                </span>
              )}
              <span className="code-default text-[#D9E4EC]">
                {' '.repeat(tabSize * 2)}
                <span className="code-keyword text-[#C4B5FD] font-semibold">if </span>
                <span>isinstance(node, (ast.If, ast.While, ast.For)):</span>
              </span>
            </div>

            {/* Line 6: complexity += 1 */}
            <div className="flex">
              {lineNumbers === 'on' && (
                <span className="w-8 select-none code-linenum text-[#94A3B8] font-mono text-right pr-3 shrink-0">
                  6
                </span>
              )}
              <span className="code-default text-[#D9E4EC]">
                {' '.repeat(tabSize * 3)}
                <span>complexity += </span>
                <span className="code-number text-[#F2C879]">1</span>
              </span>
            </div>

            {/* Line 7: return {"complexity": complexity} */}
            <div className="flex">
              {lineNumbers === 'on' && (
                <span className="w-8 select-none code-linenum text-[#94A3B8] font-mono text-right pr-3 shrink-0">
                  7
                </span>
              )}
              <span className="code-default text-[#D9E4EC]">
                {' '.repeat(tabSize)}
                <span className="code-keyword text-[#C4B5FD] font-semibold">return </span>
                <span>{'{'}</span>
                <span className="code-string text-[#F2C879]">&quot;complexity&quot;</span>
                <span>: complexity{'}'}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex items-center justify-end pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving || isResetting}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white transition-all shadow-md shadow-emerald-950/40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-100" />
              <span>Saving Preferences...</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>Save Editor Preferences</span>
            </>
          )}
        </button>
      </div>

      {/* Reset Confirmation Modal */}
      {isResetModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-editor-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isResetting) {
              setIsResetModalOpen(false);
            }
          }}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div className="w-full max-w-md bg-dark-900 border border-dark-700/90 rounded-2xl shadow-2xl p-6 text-slate-100 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="reset-editor-title" className="text-base font-bold text-white tracking-tight">
                    Reset Editor Preferences?
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Restore default editor settings
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                disabled={isResetting}
                aria-label="Close reset confirmation"
                className="p-1 rounded-lg hover:bg-dark-800 text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-dark-850/80 border border-dark-750 rounded-xl p-3.5">
              This will restore all Editor Preferences to their default settings. Your profile, security, appearance, and analysis preferences will remain unchanged.
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                disabled={isResetting}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-dark-850 hover:bg-dark-800 text-slate-300 border border-dark-700/80 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={isResetting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-all shadow-md shadow-emerald-950/40 cursor-pointer disabled:cursor-not-allowed"
              >
                {isResetting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Resetting...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Confirm Reset</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default EditorPreferencesSection;


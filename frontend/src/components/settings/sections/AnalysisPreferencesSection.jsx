import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FileSearch,
  RotateCcw,
  Save,
  Loader2,
  AlertCircle,
  FileCode2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  usePreferences,
  DEFAULT_ANALYSIS_PREFERENCES,
} from '../../../context/PreferencesContext';

const VALID_FILENAME_REGEX = /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.py$/;

export const validatePythonFilename = (value) => {
  if (typeof value !== 'string') {
    return 'Default Python filename must be a string.';
  }
  const clean = value.trim();
  if (!clean) {
    return 'Default Python filename cannot be empty.';
  }
  if (clean.includes('/') || clean.includes('\\') || clean.includes('..')) {
    return "Default Python filename cannot contain path separators or '..'.";
  }
  if (clean.length > 255) {
    return 'Default Python filename cannot exceed 255 characters.';
  }
  if (!clean.toLowerCase().endsWith('.py')) {
    return 'Default Python filename must end with .py.';
  }
  if (clean.toLowerCase() === '.py' || !VALID_FILENAME_REGEX.test(clean)) {
    return 'Enter a valid filename ending with .py (letters, numbers, _, -, . only).';
  }
  return null;
};

export const AnalysisPreferencesSection = ({ onToast }) => {
  const {
    analysis,
    updateAnalysis,
    savePreferences,
    resetAnalysisDefaults,
    refreshPreferences,
    isLoading,
    loadError,
    isSaving,
  } = usePreferences();

  const currentAnalysis = analysis || DEFAULT_ANALYSIS_PREFERENCES;

  const [autoSaveHistory, setAutoSaveHistory] = useState(
    currentAnalysis.autoSaveHistory !== false
  );
  const [showCodeQualitySuggestions, setShowCodeQualitySuggestions] = useState(
    currentAnalysis.showCodeQualitySuggestions !== false
  );
  const [showWarningDetails, setShowWarningDetails] = useState(
    currentAnalysis.showWarningDetails !== false
  );
  const [displayComplexityMetrics, setDisplayComplexityMetrics] = useState(
    currentAnalysis.displayComplexityMetrics !== false
  );
  const [defaultPythonFilename, setDefaultPythonFilename] = useState(
    currentAnalysis.defaultPythonFilename || DEFAULT_ANALYSIS_PREFERENCES.defaultPythonFilename
  );

  const [filenameError, setFilenameError] = useState(null);
  const [error, setError] = useState(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Prevent background scrolling while modal is open
  useEffect(() => {
    if (!isResetModalOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isResetModalOpen]);

  // Sync local controlled state whenever individual backend/context fields update
  useEffect(() => {
    setAutoSaveHistory(currentAnalysis.autoSaveHistory !== false);
  }, [currentAnalysis.autoSaveHistory]);

  useEffect(() => {
    setShowCodeQualitySuggestions(currentAnalysis.showCodeQualitySuggestions !== false);
  }, [currentAnalysis.showCodeQualitySuggestions]);

  useEffect(() => {
    setShowWarningDetails(currentAnalysis.showWarningDetails !== false);
  }, [currentAnalysis.showWarningDetails]);

  useEffect(() => {
    setDisplayComplexityMetrics(currentAnalysis.displayComplexityMetrics !== false);
  }, [currentAnalysis.displayComplexityMetrics]);

  useEffect(() => {
    setDefaultPythonFilename(
      currentAnalysis.defaultPythonFilename || DEFAULT_ANALYSIS_PREFERENCES.defaultPythonFilename
    );
    setFilenameError(null);
  }, [currentAnalysis.defaultPythonFilename]);

  const handleFilenameChange = (e) => {
    const nextValue = e.target.value;
    setDefaultPythonFilename(nextValue);
    setFilenameError(validatePythonFilename(nextValue));
    setError(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);

    const validationErr = validatePythonFilename(defaultPythonFilename);
    if (validationErr) {
      setFilenameError(validationErr);
      setError(validationErr);
      return;
    }

    const cleanFilename = defaultPythonFilename.trim();
    const payload = {
      analysis: {
        autoSaveHistory,
        showCodeQualitySuggestions,
        showWarningDetails,
        displayComplexityMetrics,
        defaultPythonFilename: cleanFilename,
      },
    };

    const res = await savePreferences(payload);
    if (res?.success) {
      setDefaultPythonFilename(cleanFilename);
      if (onToast) onToast('Analysis preferences saved successfully!', 'success');
    } else {
      const msg = res?.error || 'Failed to save analysis preferences.';
      setError(msg);
      if (onToast) onToast(msg, 'error');
    }
  };

  const handleConfirmReset = async () => {
    setError(null);

    const res = await resetAnalysisDefaults();
    setIsResetModalOpen(false);

    if (res?.success !== false) {
      setAutoSaveHistory(DEFAULT_ANALYSIS_PREFERENCES.autoSaveHistory);
      setShowCodeQualitySuggestions(DEFAULT_ANALYSIS_PREFERENCES.showCodeQualitySuggestions);
      setShowWarningDetails(DEFAULT_ANALYSIS_PREFERENCES.showWarningDetails);
      setDisplayComplexityMetrics(DEFAULT_ANALYSIS_PREFERENCES.displayComplexityMetrics);
      setDefaultPythonFilename(DEFAULT_ANALYSIS_PREFERENCES.defaultPythonFilename);
      setFilenameError(null);
      if (onToast) onToast('Analysis preferences reset to default values.', 'success');
    } else {
      const msg = res?.error || 'Failed to reset analysis preferences.';
      setError(msg);
      if (onToast) onToast(msg, 'error');
    }
  };

  const controlsDisabled = Boolean(isLoading || isSaving);

  const toggleItems = [
    {
      id: 'toggle-auto-save-history',
      label: 'Automatically Save Analysis History',
      description: 'Automatically save completed analyses to your history.',
      checked: autoSaveHistory,
      onToggle: () => {
        const next = !autoSaveHistory;
        setAutoSaveHistory(next);
        if (typeof updateAnalysis === 'function') {
          updateAnalysis({ autoSaveHistory: next });
        }
        setError(null);
      },
    },
    {
      id: 'toggle-show-suggestions',
      label: 'Show Code Quality Suggestions',
      description: 'Display recommendations to improve code quality.',
      checked: showCodeQualitySuggestions,
      onToggle: () => {
        const next = !showCodeQualitySuggestions;
        setShowCodeQualitySuggestions(next);
        if (typeof updateAnalysis === 'function') {
          updateAnalysis({ showCodeQualitySuggestions: next });
        }
        setError(null);
      },
    },
    {
      id: 'toggle-show-warning-details',
      label: 'Show Warning Details',
      description: 'Show detailed warnings and suggested fixes.',
      checked: showWarningDetails,
      onToggle: () => {
        const next = !showWarningDetails;
        setShowWarningDetails(next);
        if (typeof updateAnalysis === 'function') {
          updateAnalysis({ showWarningDetails: next });
        }
        setError(null);
      },
    },
    {
      id: 'toggle-display-complexity',
      label: 'Display Complexity Metrics',
      description: 'Show cyclomatic complexity metrics in analysis results.',
      checked: displayComplexityMetrics,
      onToggle: () => {
        const next = !displayComplexityMetrics;
        setDisplayComplexityMetrics(next);
        if (typeof updateAnalysis === 'function') {
          updateAnalysis({ displayComplexityMetrics: next });
        }
        setError(null);
      },
    },
  ];

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-5 border-b border-dark-800 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <FileSearch className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Analysis Preferences
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize how analysis results are displayed, saved, and managed.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsResetModalOpen(true)}
          disabled={controlsDisabled}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-dark-850 hover:bg-dark-800 disabled:opacity-50 text-slate-300 hover:text-white border border-dark-700/80 text-xs font-mono transition-all cursor-pointer disabled:cursor-not-allowed shadow-sm"
        >
          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
          <span>Reset to Defaults</span>
        </button>
      </div>

      {/* Loading Indicator */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-xl bg-dark-850/80 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5"
        >
          <Loader2 className="w-4 h-4 shrink-0 animate-spin text-emerald-400" />
          <span>Loading saved analysis preferences...</span>
        </div>
      )}

      {/* Backend Load Error */}
      {loadError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center justify-between gap-2.5 flex-wrap"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{loadError}</span>
          </div>
          {typeof refreshPreferences === 'function' && (
            <button
              type="button"
              onClick={() => refreshPreferences()}
              disabled={isLoading}
              className="px-2.5 py-1 rounded-lg bg-rose-900/50 hover:bg-rose-800/70 text-rose-200 border border-rose-700/60 text-[11px] font-mono cursor-pointer transition-colors"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Save / Validation Error */}
      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* Toggle Switches Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {toggleItems.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <label
                  htmlFor={item.id}
                  className="text-xs font-mono font-medium text-slate-200 block cursor-pointer"
                >
                  {item.label}
                </label>
                <span className="text-[11px] text-slate-400 block mt-0.5 leading-relaxed">
                  {item.description}
                </span>
              </div>

              <button
                id={item.id}
                type="button"
                onClick={item.onToggle}
                disabled={controlsDisabled}
                role="switch"
                aria-checked={item.checked}
                aria-label={item.label}
                className={`w-12 h-6 shrink-0 rounded-full transition-colors relative cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  item.checked
                    ? 'bg-emerald-600 border-emerald-500/80'
                    : 'bg-dark-700 border-dark-600'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white transition-transform shadow-sm absolute top-[3px] left-0 ${
                    item.checked ? 'translate-x-[26px]' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        {/* Default Python Filename Text Input */}
        <div className="p-4 rounded-xl bg-dark-850/60 border border-dark-750/70 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label
              htmlFor="default-python-filename"
              className="text-xs font-mono font-medium text-slate-200"
            >
              Default Python Filename
            </label>
            <span className="text-[11px] font-mono text-slate-500">
              Default: main.py • Must end with .py
            </span>
          </div>

          <div className="relative">
            <FileCode2 className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="default-python-filename"
              type="text"
              value={defaultPythonFilename}
              onChange={handleFilenameChange}
              disabled={controlsDisabled}
              placeholder="main.py"
              maxLength={255}
              aria-invalid={Boolean(filenameError)}
              className={`w-full bg-dark-900 border rounded-xl pl-10 pr-4 py-2.5 text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:ring-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                filenameError
                  ? 'border-rose-500/70 focus:border-rose-500 focus:ring-rose-500'
                  : 'border-dark-700/80 focus:border-emerald-500 focus:ring-emerald-500'
              }`}
            />
          </div>

          {filenameError ? (
            <p role="alert" className="text-[11px] text-rose-400 font-mono">
              {filenameError}
            </p>
          ) : (
            <p className="text-[11px] text-slate-400">
              Used as the filename when starting a new analysis.
            </p>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            disabled={controlsDisabled || Boolean(filenameError)}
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
                <span>Save Analysis Preferences</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Reset Confirmation Modal */}
      {isResetModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-analysis-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSaving) {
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
                  <h3 id="reset-analysis-title" className="text-base font-bold text-white tracking-tight">
                    Reset Analysis Preferences?
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Restore default analyzer settings
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                disabled={isSaving}
                aria-label="Close reset confirmation"
                className="p-1 rounded-lg hover:bg-dark-800 text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-dark-850/80 border border-dark-750 rounded-xl p-3.5">
              This will reset all Analysis Preferences to their default settings, including enabling all toggles and restoring the filename to{' '}
              <span className="font-mono text-emerald-400 font-semibold">main.py</span>. Other settings will remain unchanged.
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                disabled={isSaving}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-dark-850 hover:bg-dark-800 text-slate-300 border border-dark-700/80 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-all shadow-md shadow-emerald-950/40 cursor-pointer disabled:cursor-not-allowed"
              >
                {isSaving ? (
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

export default AnalysisPreferencesSection;

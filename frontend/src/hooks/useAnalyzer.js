import { useState, useCallback, useEffect, useRef } from 'react';
import { analyzeCode, checkHealth } from '../services/analyzerApi';
import { DEFAULT_EXAMPLE_CODE, ADVANCED_EXAMPLE_CODE } from '../utils/formatAnalysis';
import { usePreferences, DEFAULT_ANALYSIS_PREFERENCES } from '../context/PreferencesContext';

export const useAnalyzer = () => {
  const { analysis: analysisPrefs } = usePreferences();
  const defaultFilename =
    analysisPrefs?.defaultPythonFilename || DEFAULT_ANALYSIS_PREFERENCES.defaultPythonFilename;

  const [code, setCode] = useState(DEFAULT_EXAMPLE_CODE);
  const [filename, setFilenameState] = useState(defaultFilename);
  const [isCustomFilename, setIsCustomFilename] = useState(false);
  const [lastAnalyzedCode, setLastAnalyzedCode] = useState(null);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'syntax_error' | 'error'
  const [errorMessage, setErrorMessage] = useState(null);
  const [backendReady, setBackendReady] = useState(null);
  const [targetLine, setTargetLine] = useState(null);

  const codeRef = useRef(DEFAULT_EXAMPLE_CODE);
  const statusRef = useRef('idle');
  const activeRequestIdRef = useRef(0);

  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // When the editor becomes empty or whitespace-only, reset analysis output to Ready for Analysis
  useEffect(() => {
    if (!code || code.trim().length === 0) {
      setResult(null);
      setStatus('idle');
      setErrorMessage(null);
      setLastAnalyzedCode(null);
      setTargetLine(null);
    }
  }, [code]);

  // Keep active filename synchronized with default preference when no custom file is loaded
  useEffect(() => {
    if (!isCustomFilename) {
      setFilenameState(defaultFilename);
    }
  }, [defaultFilename, isCustomFilename]);

  const setFilename = useCallback(
    (nextFilename) => {
      if (nextFilename) {
        setIsCustomFilename(true);
        setFilenameState(nextFilename);
      } else {
        setIsCustomFilename(false);
        setFilenameState(defaultFilename);
      }
    },
    [defaultFilename]
  );

  // Initial backend health check
  useEffect(() => {
    checkHealth()
      .then((data) => {
        setBackendReady(data.status === 'ok');
      })
      .catch(() => {
        setBackendReady(false);
      });
  }, []);

  const runAnalysis = useCallback(async (codeToAnalyze = code, customFilename = filename) => {
    // Detect empty or whitespace-only code using code.trim().length === 0
    if (!codeToAnalyze || codeToAnalyze.trim().length === 0) {
      setErrorMessage('Please provide Python source code to analyze.');
      setStatus('error');
      return;
    }

    // Prevent duplicate analysis requests while an analysis is running
    if (statusRef.current === 'loading') {
      return;
    }

    const requestId = ++activeRequestIdRef.current;
    setStatus('loading');
    setErrorMessage(null);

    try {
      const activeFilename = customFilename || filename || defaultFilename || 'main.py';
      const data = await analyzeCode(codeToAnalyze, activeFilename);

      // Discard response if a newer analysis request was started in the meantime
      if (requestId !== activeRequestIdRef.current) {
        return;
      }

      // If user cleared the editor while request was in-flight, remain in empty state
      if (codeRef.current.trim().length === 0) {
        setResult(null);
        setStatus('idle');
        return;
      }

      setResult(data);
      setLastAnalyzedCode(codeToAnalyze);
      if (data.status === 'syntax_error') {
        setStatus('syntax_error');
      } else {
        setStatus('success');
      }
      setBackendReady(true);
    } catch (err) {
      if (err.isCancelled) return;
      if (requestId !== activeRequestIdRef.current) {
        return;
      }
      if (codeRef.current.trim().length === 0) {
        setResult(null);
        setStatus('idle');
        return;
      }
      setStatus('error');
      setErrorMessage(err.message || 'An error occurred during analysis.');
      if (err.isNetworkError) {
        setBackendReady(false);
      } else {
        setBackendReady(true);
      }
    }
  }, [code, filename, defaultFilename]);

  const clearCode = useCallback(() => {
    setCode('');
    setLastAnalyzedCode(null);
    setIsCustomFilename(false);
    setFilenameState(defaultFilename);
    setResult(null);
    setStatus('idle');
    setErrorMessage(null);
    setTargetLine(null);
  }, [defaultFilename]);

  const loadExample = useCallback((type = 'advanced') => {
    const example = type === 'advanced' ? ADVANCED_EXAMPLE_CODE : DEFAULT_EXAMPLE_CODE;
    setCode(example);
    setLastAnalyzedCode(null);
    setIsCustomFilename(true);
    setFilenameState(type === 'advanced' ? 'advanced_demo.py' : 'example.py');
    setResult(null);
    setStatus('idle');
    setErrorMessage(null);
    setTargetLine(null);
  }, []);

  const navigateToLine = useCallback((line) => {
    if (line) {
      setTargetLine({ line, timestamp: Date.now() });
    }
  }, []);

  const loadHistoryItem = useCallback((historyRecord) => {
    if (!historyRecord) return;
    if (historyRecord.source_code !== undefined && historyRecord.source_code !== null) {
      setCode(historyRecord.source_code);
      setLastAnalyzedCode(historyRecord.source_code);
    }
    if (historyRecord.filename) {
      setIsCustomFilename(true);
      setFilenameState(historyRecord.filename);
    }
    const reconstructedResult = {
      status: historyRecord.status || 'success',
      valid: historyRecord.status === 'success',
      quality_score: historyRecord.quality_score,
      quality_rating: historyRecord.quality_rating,
      metrics: historyRecord.metrics,
      warnings: historyRecord.findings?.warnings || [],
      suggestions: historyRecord.findings?.suggestions || [],
      todos: historyRecord.findings?.todos || [],
      fixmes: historyRecord.findings?.fixmes || [],
      summary: historyRecord.summary || {
        warning_count: (historyRecord.findings?.warnings || []).length,
        suggestion_count: (historyRecord.findings?.suggestions || []).length,
        todo_count: (historyRecord.findings?.todos || []).length,
        fixme_count: (historyRecord.findings?.fixmes || []).length,
        quality_rating: historyRecord.quality_rating,
      },
    };
    setResult(reconstructedResult);
    setStatus(historyRecord.status === 'syntax_error' ? 'syntax_error' : 'success');
    setErrorMessage(null);
    setTargetLine(null);
  }, []);

  const isStale = Boolean(
    result &&
    lastAnalyzedCode !== null &&
    code.trim().length > 0 &&
    code !== lastAnalyzedCode &&
    (status === 'success' || status === 'syntax_error')
  );

  return {
    code,
    setCode,
    filename,
    setFilename,
    result,
    status,
    errorMessage,
    backendReady,
    targetLine,
    runAnalysis,
    clearCode,
    loadExample,
    navigateToLine,
    loadHistoryItem,
    isStale,
  };
};

export default useAnalyzer;

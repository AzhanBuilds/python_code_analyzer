import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { getPreferences, updatePreferences as apiUpdatePreferences } from '../services/settingsApi';

export const DEFAULT_EDITOR_PREFERENCES = {
  fontSize: 13,
  tabSize: 4,
  wordWrap: 'on',
  lineNumbers: 'on',
  minimap: false,
  automaticLayout: true,
};

export const DEFAULT_ANALYSIS_PREFERENCES = {
  autoSaveHistory: true,
  showCodeQualitySuggestions: true,
  showWarningDetails: true,
  displayComplexityMetrics: true,
  defaultPythonFilename: 'main.py',
};

export const DEFAULT_THEME = 'dark';

const LOCAL_STORAGE_KEY = 'pca_preferences_v1';

const getInitialLocalPreferences = () => {
  if (typeof window === 'undefined') {
    return {
      theme: DEFAULT_THEME,
      effectiveTheme: DEFAULT_THEME,
      isDark: true,
      editor: DEFAULT_EDITOR_PREFERENCES,
      analysis: DEFAULT_ANALYSIS_PREFERENCES,
    };
  }
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        theme: parsed.theme || DEFAULT_THEME,
        editor: { ...DEFAULT_EDITOR_PREFERENCES, ...(parsed.editor || {}) },
        analysis: { ...DEFAULT_ANALYSIS_PREFERENCES, ...(parsed.analysis || {}) },
      };
    }
  } catch (e) {
    // Ignore JSON parse errors and return defaults
  }
  return {
    theme: DEFAULT_THEME,
    editor: DEFAULT_EDITOR_PREFERENCES,
    analysis: DEFAULT_ANALYSIS_PREFERENCES,
  };
};

const PreferencesContext = createContext(null);

export const PreferencesProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [preferences, setPreferences] = useState(getInitialLocalPreferences);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasLoadedFromBackend, setHasLoadedFromBackend] = useState(false);

  const [effectiveTheme, setEffectiveTheme] = useState(() => {
    const pref = preferences.theme || DEFAULT_THEME;
    if (pref === 'system' && typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return pref === 'light' ? 'light' : 'dark';
  });

  // Sync theme with DOM and OS preferences
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const currentPref = preferences.theme || DEFAULT_THEME;
      let effective = currentPref;
      if (currentPref === 'system') {
        effective = mediaQuery.matches ? 'dark' : 'light';
      }

      setEffectiveTheme(effective);
      const root = document.documentElement;
      if (effective === 'dark') {
        root.classList.add('dark');
        root.classList.remove('light');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.add('light');
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
    };

    applyTheme();

    const handleMediaChange = () => {
      if ((preferences.theme || DEFAULT_THEME) === 'system') {
        applyTheme();
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleMediaChange);
      return () => mediaQuery.removeEventListener('change', handleMediaChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleMediaChange);
      return () => mediaQuery.removeListener(handleMediaChange);
    }
  }, [preferences.theme]);

  // Persist to localStorage whenever preferences change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(preferences));
    } catch (e) {
      // Ignore localStorage write quota errors
    }
  }, [preferences]);

  const refreshPreferences = useCallback(async () => {
    if (!isAuthenticated) {
      return null;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const backendPrefs = await getPreferences();
      if (backendPrefs) {
        const normalized = {
          theme: backendPrefs.theme || DEFAULT_THEME,
          editor: { ...DEFAULT_EDITOR_PREFERENCES, ...(backendPrefs.editor || {}) },
          analysis: { ...DEFAULT_ANALYSIS_PREFERENCES, ...(backendPrefs.analysis || {}) },
        };
        setPreferences(normalized);
        setHasLoadedFromBackend(true);
        return normalized;
      }
      setHasLoadedFromBackend(true);
      return null;
    } catch (err) {
      setLoadError(err?.message || 'Failed to load preferences from server.');
      setHasLoadedFromBackend(true);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  // Fetch backend preferences once authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      setHasLoadedFromBackend(false);
      setLoadError(null);
      return;
    }

    let isMounted = true;
    const fetchBackendPrefs = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const backendPrefs = await getPreferences();
        if (isMounted && backendPrefs) {
          setPreferences({
            theme: backendPrefs.theme || DEFAULT_THEME,
            editor: { ...DEFAULT_EDITOR_PREFERENCES, ...(backendPrefs.editor || {}) },
            analysis: { ...DEFAULT_ANALYSIS_PREFERENCES, ...(backendPrefs.analysis || {}) },
          });
          setHasLoadedFromBackend(true);
        }
      } catch (err) {
        if (isMounted) {
          setLoadError(err?.message || 'Failed to load preferences from server.');
          setHasLoadedFromBackend(true);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchBackendPrefs();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Update theme
  const updateTheme = useCallback(async (newTheme) => {
    setPreferences((prev) => ({
      ...prev,
      theme: newTheme,
    }));

    if (isAuthenticated) {
      try {
        await apiUpdatePreferences({ theme: newTheme });
      } catch (e) {
        // Still saved locally
      }
    }
  }, [isAuthenticated]);

  // Update editor preferences
  const updateEditor = useCallback((newEditorValues) => {
    setPreferences((prev) => ({
      ...prev,
      editor: {
        ...prev.editor,
        ...newEditorValues,
      },
    }));
  }, []);

  // Update analysis preferences locally
  const updateAnalysis = useCallback((newAnalysisValues) => {
    setPreferences((prev) => ({
      ...prev,
      analysis: {
        ...prev.analysis,
        ...newAnalysisValues,
      },
    }));
  }, []);

  // Reset editor preferences to default
  const resetEditorDefaults = useCallback(async () => {
    const defaultEditor = { ...DEFAULT_EDITOR_PREFERENCES };
    setPreferences((prev) => ({
      ...prev,
      editor: defaultEditor,
    }));

    if (isAuthenticated) {
      try {
        await apiUpdatePreferences({ editor: defaultEditor });
      } catch (e) {
        // Saved locally
      }
    }
  }, [isAuthenticated]);

  // Reset only analysis preferences to default (preserving theme & editor)
  const resetAnalysisDefaults = useCallback(async () => {
    const defaultAnalysis = { ...DEFAULT_ANALYSIS_PREFERENCES };
    setIsSaving(true);
    try {
      if (isAuthenticated) {
        const res = await apiUpdatePreferences({ resetAnalysis: true });
        if (res?.preferences) {
          setPreferences((prev) => ({
            theme: res.preferences.theme || prev.theme || DEFAULT_THEME,
            editor: { ...DEFAULT_EDITOR_PREFERENCES, ...(res.preferences.editor || prev.editor || {}) },
            analysis: { ...DEFAULT_ANALYSIS_PREFERENCES, ...(res.preferences.analysis || {}) },
          }));
        } else {
          setPreferences((prev) => ({
            ...prev,
            analysis: defaultAnalysis,
          }));
        }
      } else {
        setPreferences((prev) => ({
          ...prev,
          analysis: defaultAnalysis,
        }));
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message || 'Failed to reset analysis preferences.' };
    } finally {
      setIsSaving(false);
    }
  }, [isAuthenticated]);

  // Save all preferences to backend
  const savePreferences = useCallback(async (newPrefs) => {
    setIsSaving(true);
    try {
      const merged = {
        theme: newPrefs.theme || preferences.theme,
        editor: { ...preferences.editor, ...(newPrefs.editor || {}) },
        analysis: { ...preferences.analysis, ...(newPrefs.analysis || {}) },
      };

      if (isAuthenticated) {
        const res = await apiUpdatePreferences(newPrefs);
        if (res?.preferences) {
          setPreferences({
            theme: res.preferences.theme || DEFAULT_THEME,
            editor: { ...DEFAULT_EDITOR_PREFERENCES, ...(res.preferences.editor || {}) },
            analysis: { ...DEFAULT_ANALYSIS_PREFERENCES, ...(res.preferences.analysis || {}) },
          });
        } else {
          setPreferences(merged);
        }
      } else {
        setPreferences(merged);
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setIsSaving(false);
    }
  }, [preferences, isAuthenticated]);

  const value = {
    theme: preferences.theme,
    effectiveTheme,
    isDark: effectiveTheme === 'dark',
    editor: preferences.editor,
    analysis: preferences.analysis,
    preferences,
    updateTheme,
    updateEditor,
    updateAnalysis,
    resetEditorDefaults,
    resetAnalysisDefaults,
    refreshPreferences,
    savePreferences,
    isLoading,
    loadError,
    isSaving,
    hasLoadedFromBackend,
  };

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const context = useContext(PreferencesContext);
  if (!context) {
    return {
      theme: DEFAULT_THEME,
      effectiveTheme: DEFAULT_THEME,
      isDark: true,
      editor: DEFAULT_EDITOR_PREFERENCES,
      analysis: DEFAULT_ANALYSIS_PREFERENCES,
      preferences: {
        theme: DEFAULT_THEME,
        editor: DEFAULT_EDITOR_PREFERENCES,
        analysis: DEFAULT_ANALYSIS_PREFERENCES,
      },
      updateTheme: () => {},
      updateEditor: () => {},
      updateAnalysis: () => {},
      resetEditorDefaults: () => {},
      resetAnalysisDefaults: async () => ({ success: true }),
      refreshPreferences: async () => null,
      savePreferences: async () => ({ success: true }),
      isLoading: false,
      loadError: null,
      isSaving: false,
    };
  }
  return context;
};

export default PreferencesContext;


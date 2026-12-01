import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, renderHook, act, waitFor } from '@testing-library/react';
import AnalysisResults from '../AnalysisResults';
import useAnalyzer from '../../../hooks/useAnalyzer';
import * as preferencesContext from '../../../context/PreferencesContext';
import * as analyzerApi from '../../../services/analyzerApi';

describe('Analysis Preferences Behavior Integration', () => {
  const sampleResult = {
    status: 'success',
    valid: true,
    quality_score: 85,
    quality_rating: 'Good',
    metrics: {
      total_lines: 18,
      functions: 2,
      classes: 1,
      imports: 1,
      loops: 1,
      conditions: 2,
      comments: 3,
      cyclomatic_complexity: 4,
    },
    warnings: [
      {
        code: 'W001',
        rule_id: 'bare-except',
        line: 10,
        severity: 'High',
        message: 'Bare except clause detected',
        suggestion: 'Catch a specific exception such as ValueError.',
      },
    ],
    suggestions: [
      {
        code: 'S001',
        rule_id: 'missing-function-docstring',
        line: 3,
        message: 'Add a docstring to describe this function.',
      },
    ],
    todos: [],
    fixmes: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockPrefs = (analysisOverrides = {}) => {
    vi.spyOn(preferencesContext, 'usePreferences').mockReturnValue({
      theme: 'dark',
      editor: preferencesContext.DEFAULT_EDITOR_PREFERENCES,
      analysis: {
        ...preferencesContext.DEFAULT_ANALYSIS_PREFERENCES,
        ...analysisOverrides,
      },
    });
  };

  it('displays suggestions, warning details, and complexity metrics when preferences are ON', () => {
    mockPrefs({
      showCodeQualitySuggestions: true,
      showWarningDetails: true,
      displayComplexityMetrics: true,
    });

    render(
      <AnalysisResults
        result={sampleResult}
        status="success"
        onNavigate={vi.fn()}
        onRetry={vi.fn()}
        onAnalyze={vi.fn()}
      />
    );

    expect(screen.getByText('Suggestions')).toBeInTheDocument();
    expect(screen.getByText('Add a docstring to describe this function.')).toBeInTheDocument();

    expect(screen.getByText('Bare except clause detected')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Catch a specific exception such as ValueError.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Expand details/i })).toBeInTheDocument();

    expect(screen.getByText('Cyclomatic Complexity')).toBeInTheDocument();
    expect(screen.getByText(/8 AST attributes/i)).toBeInTheDocument();
  });

  it('hides suggestions, warning details, and complexity metrics when OFF without removing warnings or core metrics', () => {
    mockPrefs({
      showCodeQualitySuggestions: false,
      showWarningDetails: false,
      displayComplexityMetrics: false,
    });

    render(
      <AnalysisResults
        result={sampleResult}
        status="success"
        onNavigate={vi.fn()}
        onRetry={vi.fn()}
        onAnalyze={vi.fn()}
      />
    );

    // Suggestions panel hidden
    expect(screen.queryByText('Suggestions')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Add a docstring to describe this function.')
    ).not.toBeInTheDocument();

    // Warning detection and severity preserved, details hidden
    expect(screen.getByText('Bare except clause detected')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(
      screen.queryByText('Catch a specific exception such as ValueError.')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Expand details/i })).not.toBeInTheDocument();

    // Cyclomatic Complexity card hidden, remaining 7 AST metrics visible
    expect(screen.queryByText('Cyclomatic Complexity')).not.toBeInTheDocument();
    expect(screen.getByText(/7 AST attributes/i)).toBeInTheDocument();
    expect(screen.getByText('Total Lines')).toBeInTheDocument();
    expect(screen.getByText('Functions')).toBeInTheDocument();
  });

  it('applies Default Python Filename preference when starting a new analysis', async () => {
    mockPrefs({ defaultPythonFilename: 'custom_service.py' });
    vi.spyOn(analyzerApi, 'checkHealth').mockResolvedValue({ status: 'ok' });
    vi.spyOn(analyzerApi, 'analyzeCode').mockResolvedValue(sampleResult);

    const { result } = renderHook(() => useAnalyzer());

    expect(result.current.filename).toBe('custom_service.py');

    await act(async () => {
      await result.current.runAnalysis('x = 1');
    });

    await waitFor(() => {
      expect(analyzerApi.analyzeCode).toHaveBeenCalledWith('x = 1', 'custom_service.py');
    });

    // Setting a custom file overrides temporarily, and clearCode restores default filename
    act(() => {
      result.current.setFilename('uploaded_file.py');
    });
    expect(result.current.filename).toBe('uploaded_file.py');

    act(() => {
      result.current.clearCode();
    });
    expect(result.current.filename).toBe('custom_service.py');
  });
});


import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import MetricCard from '../MetricCard';
import AnalysisResults from '../AnalysisResults';
import useAnalyzer from '../../../hooks/useAnalyzer';
import * as analyzerApi from '../../../services/analyzerApi';
import { Boxes } from 'lucide-react';

vi.mock('../../../services/analyzerApi', () => ({
  analyzeCode: vi.fn(),
  checkHealth: vi.fn().mockResolvedValue({ status: 'ok' }),
}));

describe('MetricCard Tooltip and Readability', () => {
  it('renders metric label, value, description, and opens tooltip on hover and focus', () => {
    render(
      <MetricCard
        label="Functions"
        value={5}
        icon={Boxes}
        description="Sync & async definitions"
        tooltip="Count of all function and async function definitions."
      />
    );

    expect(screen.getByText('Functions')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('Sync & async definitions')).toBeInTheDocument();

    const infoButton = screen.getByRole('button', { name: /info about functions/i });
    expect(infoButton).toBeInTheDocument();

    // Hover to show tooltip
    fireEvent.mouseEnter(infoButton);
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveTextContent('Count of all function and async function definitions.');
    // Check preferred bottom placement class
    expect(tooltip.className).toContain('top-full mt-2');

    // Mouse leave to hide tooltip
    fireEvent.mouseLeave(infoButton);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Focus to show tooltip
    fireEvent.focus(infoButton);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    // Escape to hide tooltip
    fireEvent.keyDown(infoButton, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

describe('AnalysisResults Outdated / Stale State', () => {
  const sampleResult = {
    status: 'success',
    valid: true,
    quality_score: 90,
    quality_rating: 'Excellent',
    metrics: { total_lines: 10, functions: 1 },
    warnings: [],
    suggestions: [],
  };

  it('displays outdated results badge and banner when code has changed after analysis', () => {
    const handleReanalyze = vi.fn();
    const { rerender } = render(
      <AnalysisResults
        result={sampleResult}
        status="success"
        onAnalyze={handleReanalyze}
        isStale={false}
      />
    );

    expect(screen.getByText('Analysis completed')).toBeInTheDocument();
    expect(screen.queryByText(/Code has changed since last analysis/i)).not.toBeInTheDocument();

    // Re-render with isStale = true
    rerender(
      <AnalysisResults
        result={sampleResult}
        status="success"
        onAnalyze={handleReanalyze}
        isStale={true}
      />
    );

    expect(screen.getByText('Results Outdated')).toBeInTheDocument();
    expect(
      screen.getByText(/Code has changed since the last analysis\. Click/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/to update the results\./i)
    ).toBeInTheDocument();

    // Verify Re-analyze button was removed from the banner
    expect(screen.queryByRole('button', { name: /re-analyze/i })).not.toBeInTheDocument();
  });

  it('renders LoadingState with updated heading and description when status is loading', () => {
    render(
      <AnalysisResults
        result={null}
        status="loading"
        onAnalyze={vi.fn()}
      />
    );

    expect(screen.getByText(/Analysis Output/i)).toBeInTheDocument();
    expect(screen.getByText('Analyzing code...')).toBeInTheDocument();
    expect(screen.getByText('Analyzing Your Code')).toBeInTheDocument();
    expect(
      screen.getByText('Checking syntax, analyzing code structure, and evaluating code quality...')
    ).toBeInTheDocument();
  });
});

describe('useAnalyzer Outdated, Reset, and Rapid Edit Behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('handles empty and whitespace code, code modification, clearing, and reanalysis', async () => {
    analyzerApi.analyzeCode.mockResolvedValue({
      status: 'success',
      valid: true,
      quality_score: 95,
      quality_rating: 'Excellent',
      metrics: { total_lines: 3 },
      findings: { warnings: [], suggestions: [] },
    });

    const { result } = renderHook(() => useAnalyzer());

    // 1. Initial state (DEFAULT_EXAMPLE_CODE loaded)
    expect(result.current.status).toBe('idle');
    expect(result.current.isStale).toBe(false);

    // 2. Reject empty or whitespace-only code without calling backend
    await act(async () => {
      await result.current.runAnalysis('   \n  \t  ');
    });
    expect(analyzerApi.analyzeCode).not.toHaveBeenCalled();
    expect(result.current.status).toBe('error');
    expect(result.current.errorMessage).toContain('Please provide Python source code');

    // 3. Successfully analyze valid code
    act(() => {
      result.current.setCode('x = 42\nprint(x)');
    });
    await act(async () => {
      await result.current.runAnalysis('x = 42\nprint(x)');
    });
    expect(analyzerApi.analyzeCode).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('success');
    expect(result.current.isStale).toBe(false);

    // 4. Modifying code after analysis triggers isStale = true
    act(() => {
      result.current.setCode('x = 42\nprint(x)\ny = 100');
    });
    expect(result.current.isStale).toBe(true);

    // 5. Re-analyzing modified code removes isStale
    await act(async () => {
      await result.current.runAnalysis('x = 42\nprint(x)\ny = 100');
    });
    expect(result.current.isStale).toBe(false);
    expect(result.current.status).toBe('success');

    // 6. Clearing the editor or entering whitespace-only resets to Ready for Analysis empty state
    act(() => {
      result.current.setCode('   ');
    });
    expect(result.current.status).toBe('idle');
    expect(result.current.result).toBeNull();
    expect(result.current.isStale).toBe(false);
  });

  it('prevents duplicate submissions while loading and discards responses if editor was cleared', async () => {
    let resolveAnalysis;
    const pendingPromise = new Promise((resolve) => {
      resolveAnalysis = resolve;
    });
    analyzerApi.analyzeCode.mockReturnValue(pendingPromise);

    const { result } = renderHook(() => useAnalyzer());

    // Trigger analysis
    let analysisPromise;
    act(() => {
      analysisPromise = result.current.runAnalysis('a = 1');
    });
    expect(result.current.status).toBe('loading');

    // Attempt duplicate submission while loading
    act(() => {
      result.current.runAnalysis('a = 1');
    });
    expect(analyzerApi.analyzeCode).toHaveBeenCalledTimes(1);

    // Clear editor while in-flight
    act(() => {
      result.current.setCode('');
    });
    expect(result.current.status).toBe('idle');

    // Resolve the in-flight request
    await act(async () => {
      resolveAnalysis({
        status: 'success',
        quality_score: 80,
      });
      await analysisPromise;
    });

    // Editor was cleared, so remains in idle empty state
    expect(result.current.status).toBe('idle');
    expect(result.current.result).toBeNull();
  });
});

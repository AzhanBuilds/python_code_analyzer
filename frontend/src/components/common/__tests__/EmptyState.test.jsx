import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EmptyState from '../EmptyState';

describe('EmptyState Component', () => {
  it('renders the centered Ready for Analysis title, ScanSearch icon, and updated description', () => {
    const { container } = render(<EmptyState />);

    expect(screen.getByText('Ready for Analysis')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Click Analyze Code to inspect your Python code, evaluate code quality, and receive actionable improvement suggestions.'
      )
    ).toBeInTheDocument();

    // Verify ScanSearch icon container is rendered
    const iconContainer = container.querySelector('.text-emerald-400');
    expect(iconContainer).toBeInTheDocument();
  });

  it('renders the Analyze Code Now button when onAnalyze is provided and handles click', () => {
    const handleAnalyze = vi.fn();
    render(<EmptyState onAnalyze={handleAnalyze} />);

    const button = screen.getByRole('button', { name: /analyze code now/i });
    expect(button).toBeInTheDocument();

    fireEvent.click(button);
    expect(handleAnalyze).toHaveBeenCalledTimes(1);
  });

  it('disables Analyze Code Now button when isCodeEmpty is true or loading is true', () => {
    const { rerender } = render(<EmptyState onAnalyze={vi.fn()} isCodeEmpty={true} />);
    expect(screen.getByRole('button', { name: /analyze code now/i })).toBeDisabled();

    rerender(<EmptyState onAnalyze={vi.fn()} loading={true} />);
    expect(screen.getByRole('button', { name: /analyzing code\.\.\./i })).toBeDisabled();
  });
});

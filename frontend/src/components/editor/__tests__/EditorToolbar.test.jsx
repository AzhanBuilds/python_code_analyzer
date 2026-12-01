import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EditorToolbar from '../EditorToolbar';

describe('EditorToolbar Component', () => {
  it('renders all action buttons in the correct sequence', () => {
    const handleUpload = vi.fn();
    const handleAnalyze = vi.fn();
    const handleLoadExample = vi.fn();
    const handleOpenHistory = vi.fn();
    const handleClear = vi.fn();

    render(
      <EditorToolbar
        onAnalyze={handleAnalyze}
        onLoadExample={handleLoadExample}
        onUploadClick={handleUpload}
        onOpenHistory={handleOpenHistory}
        onClear={handleClear}
        loading={false}
        isUploading={false}
        lineCount={12}
        charCount={240}
        filename={null}
      />
    );

    const buttons = screen.getAllByRole('button');
    const buttonTexts = buttons.map((b) => b.textContent.trim());

    // Verify presence and order: Analyze Code -> Load Example -> Upload .py -> History -> Clear
    expect(buttonTexts[0]).toContain('Analyze Code');
    expect(buttonTexts[1]).toContain('Load Example');
    expect(buttonTexts[2]).toContain('Upload .py');
    expect(buttonTexts[3]).toContain('History');
    expect(buttonTexts[4]).toContain('Clear');
  });

  it('triggers onUploadClick when Upload .py is clicked', () => {
    const handleUpload = vi.fn();

    render(
      <EditorToolbar
        onAnalyze={vi.fn()}
        onLoadExample={vi.fn()}
        onUploadClick={handleUpload}
        onOpenHistory={vi.fn()}
        onClear={vi.fn()}
        loading={false}
        isUploading={false}
        lineCount={5}
        charCount={50}
        filename={null}
      />
    );

    const uploadBtn = screen.getByRole('button', { name: /upload \.py/i });
    fireEvent.click(uploadBtn);
    expect(handleUpload).toHaveBeenCalledTimes(1);
  });

  it('does not display filename or line and char counters in the toolbar row', () => {
    render(
      <EditorToolbar
        onAnalyze={vi.fn()}
        onLoadExample={vi.fn()}
        onUploadClick={vi.fn()}
        onOpenHistory={vi.fn()}
        onClear={vi.fn()}
        loading={false}
        isUploading={false}
        lineCount={42}
        charCount={1024}
        filename="custom_script.py"
      />
    );

    expect(screen.queryByText('custom_script.py')).not.toBeInTheDocument();
    expect(screen.queryByText('42 lines')).not.toBeInTheDocument();
    expect(screen.queryByText('1024 chars')).not.toBeInTheDocument();
  });

  it('disables Analyze Code button when isCodeEmpty is true or loading is true', () => {
    const { rerender } = render(
      <EditorToolbar
        onAnalyze={vi.fn()}
        onLoadExample={vi.fn()}
        onClear={vi.fn()}
        loading={false}
        isUploading={false}
        isCodeEmpty={true}
      />
    );

    const analyzeBtn = screen.getByRole('button', { name: /analyze code/i });
    expect(analyzeBtn).toBeDisabled();

    rerender(
      <EditorToolbar
        onAnalyze={vi.fn()}
        onLoadExample={vi.fn()}
        onClear={vi.fn()}
        loading={true}
        isUploading={false}
        isCodeEmpty={false}
      />
    );
    expect(screen.getByRole('button', { name: /analyzing code\.\.\./i })).toBeDisabled();
  });
});


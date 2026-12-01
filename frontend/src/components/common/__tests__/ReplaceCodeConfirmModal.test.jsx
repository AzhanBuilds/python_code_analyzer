import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ReplaceCodeConfirmModal from '../ReplaceCodeConfirmModal';

describe('ReplaceCodeConfirmModal Component', () => {
  it('renders modal when isOpen is true with filename and size', () => {
    render(
      <ReplaceCodeConfirmModal
        isOpen={true}
        fileName="data_processor.py"
        fileSize="15.2 KB"
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Replace Existing Code?')).toBeInTheDocument();
    expect(screen.getByText('data_processor.py')).toBeInTheDocument();
    expect(screen.getByText('(15.2 KB)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /replace code/i })).toBeInTheDocument();
  });

  it('calls onClose when Cancel is clicked', () => {
    const handleClose = vi.fn();
    render(
      <ReplaceCodeConfirmModal
        isOpen={true}
        fileName="test.py"
        fileSize="1 KB"
        onConfirm={vi.fn()}
        onClose={handleClose}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('calls onConfirm when Replace Code is clicked', () => {
    const handleConfirm = vi.fn();
    const handleClose = vi.fn();
    render(
      <ReplaceCodeConfirmModal
        isOpen={true}
        fileName="test.py"
        fileSize="1 KB"
        onConfirm={handleConfirm}
        onClose={handleClose}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /replace code/i }));
    expect(handleConfirm).toHaveBeenCalledTimes(1);
  });

  it('does not render when isOpen is false', () => {
    render(
      <ReplaceCodeConfirmModal
        isOpen={false}
        fileName="test.py"
        fileSize="1 KB"
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByText('Replace Existing Code?')).not.toBeInTheDocument();
  });
});


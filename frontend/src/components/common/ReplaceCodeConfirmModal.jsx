import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FileUp, X, AlertTriangle, ArrowRight } from 'lucide-react';

export const ReplaceCodeConfirmModal = ({
  isOpen,
  fileName,
  fileSize,
  onConfirm,
  onClose,
}) => {
  const cancelBtnRef = useRef(null);
  const modalRef = useRef(null);

  // Set initial focus to cancel button to prevent accidental overwrite
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        cancelBtnRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Handle keyboard events (Escape to close, Tab trap)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusableElements = modalRef.current?.querySelectorAll(
          'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusableElements || focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-dialog-title"
      aria-describedby="replace-dialog-description"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        ref={modalRef}
        className="w-full max-w-sm sm:max-w-md rounded-2xl bg-dark-900 border border-dark-700/90 p-5 sm:p-6 shadow-2xl shadow-black/95 animate-in zoom-in-95 duration-150 text-slate-100 relative"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 shadow-lg shadow-emerald-950/50 shrink-0">
              <FileUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3
                id="replace-dialog-title"
                className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug"
              >
                Replace Existing Code?
              </h3>
              <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-medium">
                File Upload
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-dark-800 transition-colors cursor-pointer -mr-1 -mt-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Box */}
        <div className="my-4 p-3.5 rounded-xl bg-dark-850/90 border border-dark-750 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 font-semibold truncate max-w-[220px]">
              {fileName || 'selected.py'}
            </span>
            {fileSize && (
              <span className="text-slate-400 text-[11px]">({fileSize})</span>
            )}
          </div>
          <p
            id="replace-dialog-description"
            className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal"
          >
            Uploading this file will overwrite the Python code currently in the editor.
            Make sure to save any unsaved changes before proceeding.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 mt-5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-dark-800 hover:bg-dark-750 active:bg-dark-700 border border-dark-700 text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-all cursor-pointer text-center"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-xs sm:text-sm font-semibold text-white transition-all shadow-lg shadow-emerald-950/50 hover:shadow-emerald-900/60 flex items-center justify-center gap-2 cursor-pointer text-center"
          >
            <span>Replace Code</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ReplaceCodeConfirmModal;


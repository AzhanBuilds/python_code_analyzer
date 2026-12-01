import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, Loader2 } from 'lucide-react';

export const DeleteRecordConfirmModal = ({
  isOpen,
  filename,
  onClose,
  onConfirm,
  isDeleting,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-dark-900 border border-dark-700/80 p-5 sm:p-6 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-center gap-3 mb-3 text-rose-400">
          <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-900/50 shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <h3 id="delete-dialog-title" className="text-base font-bold text-white tracking-tight">
            Delete Analysis Record?
          </h3>
        </div>

        <p className="text-xs text-slate-300 mb-5 leading-relaxed">
          Are you sure you want to permanently delete the analysis record for{' '}
          <strong className="font-mono text-white font-semibold">
            {filename || 'untitled.py'}
          </strong>
          ? This action cannot be undone.
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-3.5 py-1.5 rounded-xl bg-dark-800 hover:bg-dark-700 text-xs font-medium text-slate-300 hover:text-white border border-dark-700/80 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-md shadow-rose-950/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Deleting…</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Record</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DeleteRecordConfirmModal;

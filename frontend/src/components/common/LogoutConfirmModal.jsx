import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { LogOut, X, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export const LogoutConfirmModal = ({ isOpen, onClose }) => {
  const { logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cancelBtnRef = useRef(null);
  const confirmBtnRef = useRef(null);
  const modalRef = useRef(null);

  // Reset state and set initial focus when opening
  useEffect(() => {
    if (isOpen) {
      setError(null);
      setLoading(false);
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
        if (!loading) {
          onClose();
        }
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
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handleConfirm = async () => {
    if (loading) return; // Prevent duplicate requests
    setLoading(true);
    setError(null);

    try {
      await logout();
      onClose();
      toast.success('You have been logged out successfully.');
      navigate('/login', { replace: true });
    } catch (err) {
      const errorMsg =
        err?.message || 'Logout failed. Please check your connection and try again.';
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (loading) return;
    setError(null);
    onClose();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !loading) {
      handleCancel();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-dialog-title"
      aria-describedby="logout-dialog-description"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
    >
      <div
        ref={modalRef}
        className="w-full max-w-sm sm:max-w-md rounded-2xl bg-dark-900 border border-dark-700/90 p-5 sm:p-6 shadow-2xl shadow-black/95 animate-in zoom-in-95 duration-200 text-slate-100 relative"
      >
        {/* Header with Emerald Badge, Title, and Close button */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-forest-900/90 border border-emerald-500/40 text-emerald-400 shadow-lg shadow-forest-950/70 shrink-0">
              <LogOut className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3
                id="logout-dialog-title"
                className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug"
              >
                Are you sure you want to log out?
              </h3>
              <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-medium">
                Session Sign-Out
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            disabled={loading}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-dark-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed -mr-1 -mt-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Confirmation Message with clear contrast */}
        <div className="my-4 p-3.5 rounded-xl bg-dark-850/90 border border-dark-750">
          <p
            id="logout-dialog-description"
            className="text-xs sm:text-sm text-slate-200 leading-relaxed font-normal"
          >
            You’ll need to log in again to access your workspace.
          </p>
        </div>

        {/* API Error Alert if request fails */}
        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs sm:text-sm flex items-start gap-2.5 animate-in fade-in"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{error}</div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 mt-5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={handleCancel}
            disabled={loading}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-dark-800 hover:bg-dark-750 active:bg-dark-700 border border-dark-700 text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-center"
          >
            Cancel
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-xs sm:text-sm font-semibold text-white transition-all shadow-lg shadow-emerald-950/50 hover:shadow-emerald-900/60 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-center"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Logging out...</span>
              </>
            ) : (
              <>
                <LogOut className="w-4 h-4 text-white" />
                <span>Log Out</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default LogoutConfirmModal;

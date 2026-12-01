import React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export const ToastContainer = ({ toasts, onDismiss }) => {
  if (!toasts || toasts.length === 0) return null;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        let icon = <Info className="w-5 h-5 text-emerald-400 shrink-0" />;
        let borderColor = 'border-emerald-500/30';
        let badgeBg = 'bg-forest-900/80 text-emerald-400 border-forest-500/40';

        if (toast.type === 'success') {
          icon = <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />;
          borderColor = 'border-emerald-500/50';
          badgeBg = 'bg-forest-900/90 text-emerald-400 border-emerald-500/40';
        } else if (toast.type === 'error') {
          icon = <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />;
          borderColor = 'border-rose-500/50';
          badgeBg = 'bg-rose-950/90 text-rose-400 border-rose-800/50';
        } else if (toast.type === 'warning') {
          icon = <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />;
          borderColor = 'border-amber-500/50';
          badgeBg = 'bg-amber-950/90 text-amber-400 border-amber-800/50';
        }

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto w-full flex items-start gap-3 p-4 rounded-xl bg-dark-900/98 border ${borderColor} shadow-2xl shadow-black/90 backdrop-blur-md transition-all animate-in slide-in-from-top-4 fade-in duration-200`}
          >
            <div className={`p-1.5 rounded-lg border ${badgeBg} mt-0.5 shrink-0 shadow-sm`}>
              {icon}
            </div>
            <div className="flex-1 text-xs sm:text-sm text-slate-100 font-medium leading-snug break-words pr-1">
              {toast.message}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-slate-200 p-1 rounded-md transition-colors -mr-1 -mt-1 cursor-pointer shrink-0"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
};

export default ToastContainer;

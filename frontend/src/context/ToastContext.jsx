import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import ToastContainer from '../components/common/ToastContainer';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({ message, type = 'info', duration = 4000 }) => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const newToast = { id, message, type, duration };

    setToasts((prev) => [...prev, newToast]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }

    return id;
  }, [removeToast]);

  const toast = useMemo(
    () => ({
      success: (message, options = {}) => addToast({ message, type: 'success', ...options }),
      error: (message, options = {}) => addToast({ message, type: 'error', ...options }),
      info: (message, options = {}) => addToast({ message, type: 'info', ...options }),
      warning: (message, options = {}) => addToast({ message, type: 'warning', ...options }),
      dismiss: removeToast,
    }),
    [addToast, removeToast]
  );

  return (
    <ToastContext.Provider value={{ toast, addToast, removeToast }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    return {
      toast: {
        success: () => {},
        error: () => {},
        info: () => {},
        warning: () => {},
        dismiss: () => {},
      },
      addToast: () => {},
      removeToast: () => {},
    };
  }
  return context;
};

export default ToastContext;

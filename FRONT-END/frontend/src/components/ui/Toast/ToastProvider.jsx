import React, { useState, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import Toast from './Toast';
import { ToastContext } from './useToast';

let _id = 0;

const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback((type, message, duration = 3500) => {
    const id = ++_id;
    setToasts(prev => [...prev, { id, type, message, duration }]);
  }, []);

  const toast = {
    success: (msg, duration) => addToast('success', msg, duration),
    error:   (msg, duration) => addToast('error',   msg, duration),
    info:    (msg, duration) => addToast('info',    msg, duration),
    warning: (msg, duration) => addToast('warning', msg, duration),
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        pointerEvents: 'none',
      }}>
        <AnimatePresence mode="sync">
          {toasts.map(t => (
            <div key={t.id} style={{ pointerEvents: 'auto' }}>
              <Toast {...t} onDismiss={dismiss} />
            </div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export default ToastProvider;

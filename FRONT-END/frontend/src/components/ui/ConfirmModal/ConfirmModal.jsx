import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, AlertCircle, X } from 'lucide-react';
import { ConfirmContext, useConfirmState } from './useConfirm';

const VARIANT_CONFIG = {
  danger:  { color: 'var(--danger)',  bg: 'var(--danger-bg, #FFF1F2)',  Icon: AlertTriangle, btnClass: 'btn-danger' },
  warning: { color: 'var(--warning)', bg: '#FFFBEB',                    Icon: AlertCircle,   btnClass: 'btn-warning' },
};

export const ConfirmModal = ({ open, title, message, confirmLabel, variant, onConfirm, onCancel }) => {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.danger;
  const { Icon } = cfg;

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Overlay */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onCancel}
            style={{
              position: 'fixed', inset: 0,
              background: 'rgba(0,0,0,0.55)',
              backdropFilter: 'blur(4px)',
              zIndex: 10000,
            }}
          />
          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -20 }}
            transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            style={{
              position: 'fixed',
              top: '50%', left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 10001,
              background: 'var(--surface)',
              borderRadius: 20,
              padding: 32,
              width: '100%',
              maxWidth: 440,
              boxShadow: '0 25px 60px rgba(0,0,0,0.2)',
              border: '1px solid var(--border)',
            }}
          >
            {/* Close */}
            <button onClick={onCancel} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)' }}>
              <X size={18} />
            </button>

            {/* Icon */}
            <div style={{
              width: 56, height: 56, borderRadius: 16,
              background: cfg.bg,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 20,
            }}>
              <Icon size={28} color={cfg.color} />
            </div>

            <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-1)', marginBottom: 10 }}>{title}</h3>
            <p style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 28 }}>{message}</p>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={onCancel}>Annuler</button>
              <button
                className="btn"
                onClick={onConfirm}
                style={{ background: cfg.color, color: '#fff', border: 'none', fontWeight: 700 }}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

const ConfirmProvider = ({ children }) => {
  const { state, confirm, handleConfirm, handleCancel } = useConfirmState();

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <ConfirmModal
        open={state.open}
        title={state.title}
        message={state.message}
        confirmLabel={state.confirmLabel}
        variant={state.variant}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    </ConfirmContext.Provider>
  );
};

export default ConfirmProvider;

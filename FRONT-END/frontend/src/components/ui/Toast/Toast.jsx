import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, XCircle, Info, AlertTriangle, X } from 'lucide-react';

const CONFIG = {
  success: { icon: CheckCircle, color: 'var(--success)', bg: 'var(--success-bg, #ECFDF5)', border: 'var(--success-border, #6EE7B7)' },
  error:   { icon: XCircle,     color: 'var(--danger)',  bg: 'var(--danger-bg, #FFF1F2)',  border: 'var(--danger-border, #FDA4AF)' },
  info:    { icon: Info,         color: '#3B82F6',        bg: '#EFF6FF',                   border: '#BFDBFE' },
  warning: { icon: AlertTriangle,color: 'var(--warning)', bg: '#FFFBEB',                   border: '#FCD34D' },
};

const Toast = ({ id, type = 'info', message, duration = 3500, onDismiss }) => {
  const cfg = CONFIG[type] || CONFIG.info;
  const Icon = cfg.icon;
  const timerRef = useRef(null);

  useEffect(() => {
    timerRef.current = setTimeout(() => onDismiss(id), duration);
    return () => clearTimeout(timerRef.current);
  }, [id, duration, onDismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 60, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 300, damping: 28 }}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        padding: '14px 16px',
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        borderLeft: `4px solid ${cfg.color}`,
        borderRadius: 12,
        boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
        minWidth: 300,
        maxWidth: 420,
        position: 'relative',
        overflow: 'hidden',
        cursor: 'default',
      }}
    >
      <Icon size={18} color={cfg.color} style={{ marginTop: 1, flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: 14, fontWeight: 500, color: 'var(--text-1)', lineHeight: 1.5 }}>
        {message}
      </span>
      <button
        onClick={() => onDismiss(id)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--text-3)', flexShrink: 0 }}
      >
        <X size={14} />
      </button>

      {/* Progress bar */}
      <motion.div
        initial={{ width: '100%' }}
        animate={{ width: '0%' }}
        transition={{ duration: duration / 1000, ease: 'linear' }}
        style={{
          position: 'absolute',
          bottom: 0, left: 0,
          height: 3,
          background: cfg.color,
          opacity: 0.4,
          borderRadius: '0 0 0 8px',
        }}
      />
    </motion.div>
  );
};

export default Toast;

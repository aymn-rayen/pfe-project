import { createContext, useContext, useRef, useState } from 'react';

export const ConfirmContext = createContext(null);

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return ctx.confirm;
};

export const useConfirmState = () => {
  const [state, setState] = useState({ open: false, title: '', message: '', confirmLabel: 'Confirmer', variant: 'danger' });
  const resolverRef = useRef(null);

  const confirm = ({ title = '', message = '', confirmLabel = 'Confirmer', variant = 'danger' }) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setState({ open: true, title, message, confirmLabel, variant });
    });
  };

  const handleConfirm = () => {
    setState(s => ({ ...s, open: false }));
    resolverRef.current?.(true);
  };

  const handleCancel = () => {
    setState(s => ({ ...s, open: false }));
    resolverRef.current?.(false);
  };

  return { state, confirm, handleConfirm, handleCancel };
};

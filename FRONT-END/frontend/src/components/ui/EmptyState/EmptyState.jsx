import React from 'react';
import { motion } from 'framer-motion';

/**
 * EmptyState — composant réutilisable pour les listes vides.
 *
 * Props :
 *   icon        — Composant Lucide (ex: Users)
 *   title       — Titre principal
 *   description — Texte explicatif (optionnel)
 *   actionLabel — Libellé du bouton CTA (optionnel)
 *   onAction    — Callback du CTA (optionnel)
 */
const EmptyState = ({ icon: Icon, title, description, actionLabel, onAction }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '60px 24px',
      textAlign: 'center',
    }}
  >
    {Icon && (
      <div style={{
        width: 80, height: 80,
        borderRadius: 24,
        background: 'var(--gray-100)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        marginBottom: 20,
      }}>
        <Icon size={40} color="var(--text-4)" />
      </div>
    )}
    <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-1)', marginBottom: 8 }}>
      {title}
    </h3>
    {description && (
      <p style={{ fontSize: 14, color: 'var(--text-3)', maxWidth: 380, lineHeight: 1.6, marginBottom: actionLabel ? 24 : 0 }}>
        {description}
      </p>
    )}
    {actionLabel && onAction && (
      <button className="btn btn-outline" onClick={onAction} style={{ marginTop: 4 }}>
        {actionLabel}
      </button>
    )}
  </motion.div>
);

export default EmptyState;

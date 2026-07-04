import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './GlobalSearch.css';

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const GROUPS = [
  {
    key: 'agents',
    label: 'Agents',
    icon: '👤',
    fetch: async (q) => {
      const r = await fetch(`${API}/api/agents?search=${encodeURIComponent(q)}&limit=5`);
      const data = await r.json();
      return (Array.isArray(data) ? data : data.items || []).map(a => ({
        id: a.matricule,
        main: `${a.prenom || ''} ${a.nom || ''}`.trim(),
        sub: `Matricule : ${a.matricule} • ${a.libelleemploi || ''}`,
        path: `/agents/${a.matricule}`,
      }));
    },
  },
  {
    key: 'postes',
    label: 'Postes',
    icon: '💼',
    fetch: async (q) => {
      const r = await fetch(`${API}/api/postes?search=${encodeURIComponent(q)}&limit=5`);
      const data = await r.json();
      return (Array.isArray(data) ? data : data.items || []).map(p => ({
        id: p.codeemplois,
        main: p.libellelongemplois || p.libellecourtemplois || p.codeemplois,
        sub: `Code : ${p.codeemplois}`,
        path: `/postes/${p.codeemplois}`,
      }));
    },
  },
  {
    key: 'competences',
    label: 'Compétences',
    icon: '⚡',
    fetch: async (q) => {
      const r = await fetch(`${API}/api/competences?search=${encodeURIComponent(q)}&limit=5`);
      const data = await r.json();
      return (Array.isArray(data) ? data : data.items || []).map(c => ({
        id: c.id,
        main: c.libelle,
        sub: c.categorie?.libelle || '',
        path: `/competences`,
      }));
    },
  },
];

const GlobalSearch = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQuery('');
      setResults({});
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Keyboard shortcut
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        open ? onClose() : null; // toggled from parent
      }
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const doSearch = useCallback(async (q) => {
    if (!q.trim()) { setResults({}); return; }
    setLoading(true);
    try {
      const fetches = await Promise.allSettled(GROUPS.map(g => g.fetch(q)));
      const mapped = {};
      GROUPS.forEach((g, i) => {
        if (fetches[i].status === 'fulfilled') mapped[g.key] = fetches[i].value;
      });
      setResults(mapped);
    } catch (_) {}
    setLoading(false);
  }, []);

  const handleInput = (e) => {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 300);
  };

  const handleSelect = (path) => {
    navigate(path);
    onClose();
  };

  const hasResults = GROUPS.some(g => (results[g.key] || []).length > 0);
  const showEmpty = query.trim().length > 1 && !loading && !hasResults;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="gs-overlay"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="gs-box"
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ type: 'spring', stiffness: 350, damping: 28 }}
            onClick={e => e.stopPropagation()}
          >
            {/* Input */}
            <div className="gs-input-row">
              <Search size={18} color="var(--text-3)" />
              <input
                ref={inputRef}
                className="gs-input"
                placeholder="Rechercher un agent, un poste, une compétence…"
                value={query}
                onChange={handleInput}
              />
              {query && (
                <button onClick={() => { setQuery(''); setResults({}); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)' }}>
                  <X size={16} />
                </button>
              )}
              {loading && <div className="spinner" style={{ width: 16, height: 16, borderTopColor: 'var(--accent)' }} />}
            </div>

            {/* Results */}
            <div className="gs-results">
              {showEmpty && <div className="gs-empty">Aucun résultat pour « {query} »</div>}
              {GROUPS.map(g => {
                const items = results[g.key] || [];
                if (!items.length) return null;
                return (
                  <div key={g.key}>
                    <div className="gs-group-label">{g.label}</div>
                    {items.map(item => (
                      <button key={item.id} className="gs-item" onClick={() => handleSelect(item.path)}>
                        <div className="gs-item-icon">{g.icon}</div>
                        <div>
                          <div className="gs-item-main">{item.main}</div>
                          {item.sub && <div className="gs-item-sub">{item.sub}</div>}
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Footer hints */}
            <div className="gs-footer">
              <span><kbd>↑↓</kbd> naviguer</span>
              <span><kbd>↵</kbd> sélectionner</span>
              <span><kbd>Esc</kbd> fermer</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GlobalSearch;

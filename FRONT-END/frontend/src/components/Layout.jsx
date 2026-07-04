import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import GlobalSearch from './ui/GlobalSearch/GlobalSearch';
import { useAuth, ROLES } from '../context/AuthContext';
import { Bell, Sun, Moon, ChevronRight, Search, LogOut, Shield } from 'lucide-react';

const pathLabels = {
  '/':               'Dashboard',
  '/agents':         'Agents',
  '/evaluations':    'Évaluations',
  '/ecarts':         'Analyse des Écarts',
  '/competences':    'Compétences',
  '/postes-vacants': 'Postes Vacants',
  '/matching':       'Matching Intelligent',
  '/mobilite':       'Mobilité Interne',
  '/postes':         'Référentiel des Emplois',
  '/plans':          'Plans de Développement',
  '/rapports':       'Rapports GPEC',
  '/conditions-poste': "Conditions d'Accès",
};

const Layout = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const { user, logout, ROLES } = useAuth();

  const toggleDark = () => {
    setDarkMode(d => !d);
    document.documentElement.setAttribute('data-theme', darkMode ? '' : 'dark');
  };

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(o => !o);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const currentLabel = pathLabels[location.pathname] ||
    Object.entries(pathLabels).find(([k]) => location.pathname.startsWith(k))?.[1] || 'GPEC';

  const isAdmin = user?.role === ROLES.ADMIN_RH;
  const roleColor = isAdmin ? '#3b82f6' : '#8b5cf6';
  const roleLabel = isAdmin ? 'Administrateur RH' : `Responsable — ${user?.departement?.split(' ')[1] || 'Dept.'}`;

  return (
    <div className="app-root">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />

      <div className={`main-area${collapsed ? ' sidebar-collapsed' : ''}`}>
        {/* Top bar */}
        <header className="topbar">
          <div className="topbar-left">
            <nav className="breadcrumb">
              <span>GPEC Sonelgaz</span>
              <ChevronRight size={13} className="breadcrumb-sep" />
              <span className="breadcrumb-current">{currentLabel}</span>
            </nav>
          </div>

          <div className="topbar-right">
            {/* Global Search */}
            <button
              className="btn btn-ghost"
              onClick={() => setSearchOpen(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 12px', borderRadius: 10,
                border: '1px solid var(--border)',
                color: 'var(--text-3)', fontSize: 13,
              }}
              title="Recherche globale (Ctrl+K)"
            >
              <Search size={15} />
              <span style={{ fontSize: 12 }}>Rechercher…</span>
              <kbd style={{
                background: 'var(--gray-100)', border: '1px solid var(--border)',
                borderRadius: 4, padding: '1px 5px', fontSize: 10, fontFamily: 'monospace'
              }}>⌘K</kbd>
            </button>

            <button className="btn btn-ghost btn-icon" onClick={toggleDark} title="Mode sombre">
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {/* User chip avec rôle */}
            {user && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '5px 12px 5px 6px',
                background: isAdmin ? 'rgba(59,130,246,0.06)' : 'rgba(139,92,246,0.06)',
                border: `1px solid ${isAdmin ? 'rgba(59,130,246,0.15)' : 'rgba(139,92,246,0.15)'}`,
                borderRadius: 999,
              }}>
                {/* Avatar avec couleur par rôle */}
                <div style={{
                  width: 28, height: 28, borderRadius: '50%',
                  background: isAdmin
                    ? 'linear-gradient(135deg, #3b82f6, #1d4ed8)'
                    : 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 10, fontWeight: 700, color: '#fff',
                }}>
                  {user.initiales}
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.2, color: 'var(--text-primary)' }}>
                    {user.nom}
                  </div>
                  <div style={{ fontSize: 10, color: roleColor, lineHeight: 1.2, fontWeight: 500 }}>
                    {isAdmin ? '🔑' : '👤'} {roleLabel}
                  </div>
                </div>

                {/* Bouton déconnexion */}
                <button
                  onClick={logout}
                  title="Se déconnecter"
                  style={{
                    marginLeft: 4, background: 'none', border: 'none',
                    cursor: 'pointer', color: 'var(--text-muted)', padding: 4,
                    borderRadius: 6, display: 'flex', alignItems: 'center',
                    transition: 'color 0.2s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  <LogOut size={14} />
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="page-content">
          {children}
        </main>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};

export default Layout;

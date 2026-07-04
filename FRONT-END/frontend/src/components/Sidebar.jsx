import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth, ROLES } from '../context/AuthContext';
import {
  LayoutDashboard, Users, Briefcase, Award, ClipboardList,
  ArrowRightLeft, KanbanSquare, BookOpen, ShieldCheck, Zap,
  Lock, ChevronLeft, ChevronRight,
} from 'lucide-react';
import sonelgazLogo from '../assets/logo_sonelgaz.png';

// Définition du menu avec les permissions requises
const navGroups = [
  {
    group: 'Principal',
    items: [
      { name: 'Dashboard',  path: '/',       icon: LayoutDashboard, permission: 'dashboard' },
      { name: 'Agents',     path: '/agents', icon: Users,            permission: 'agents'    },
    ],
  },
  {
    group: 'GPEC',
    items: [
      { name: 'Évaluations',        path: '/evaluations', icon: ClipboardList, permission: 'evaluations' },
      { name: 'Écarts',             path: '/ecarts',      icon: Zap,           permission: 'ecarts'      },
      { name: 'Référentiel Emplois',path: '/postes',      icon: Briefcase,     permission: 'postes'      },
      { name: 'Référentiel Comp.',  path: '/competences', icon: Award,         permission: 'competences' },
    ],
  },
  {
    group: 'Postes & Mobilité',
    items: [
      { name: "Conditions d'Accès", path: '/conditions-poste', icon: BookOpen,  permission: 'conditions' },
      { name: 'Matching',           path: '/matching',          icon: ShieldCheck, permission: 'matching' },
      { name: 'Mobilité',           path: '/mobilite',          icon: ArrowRightLeft, permission: 'mobilite' },
    ],
  },
  {
    group: 'Développement',
    items: [
      { name: 'Plans de Dev.', path: '/plans', icon: KanbanSquare, permission: 'plans' },
    ],
  },
];

const Sidebar = ({ collapsed, onToggle }) => {
  const location = useLocation();
  const { can, user, ROLES } = useAuth();

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon" style={{ padding: 0, overflow: 'hidden', background: 'transparent', border: 'none' }}>
          <img src={sonelgazLogo} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <div className="sidebar-logo-text">
          <h2>GPEC Core</h2>
          <span>Sonelgaz — RH Platform</span>
        </div>
      </div>

      {/* Rôle badge */}
      {user && !collapsed && (
        <div style={{
          margin: '0 12px 12px',
          padding: '8px 12px',
          borderRadius: 10,
          background: user.role === ROLES.ADMIN_RH
            ? 'linear-gradient(135deg, rgba(59,130,246,0.12), rgba(29,78,216,0.08))'
            : 'linear-gradient(135deg, rgba(139,92,246,0.12), rgba(109,40,217,0.08))',
          border: user.role === ROLES.ADMIN_RH
            ? '1px solid rgba(59,130,246,0.25)'
            : '1px solid rgba(139,92,246,0.25)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%',
            background: user.role === ROLES.ADMIN_RH
              ? 'linear-gradient(135deg, #3b82f6, #1d4ed8)'
              : 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0,
          }}>
            {user.initiales}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user.nom}
            </div>
            <div style={{
              fontSize: 10, color: user.role === ROLES.ADMIN_RH ? '#60a5fa' : '#a78bfa',
              fontWeight: 500,
            }}>
              {user.role === ROLES.ADMIN_RH ? '🔑 Admin RH' : '👤 Responsable'}
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="sidebar-nav">
        {navGroups.map((group) => {
          // N'afficher que les groupes qui ont au moins 1 item lisible
          const visibleItems = group.items.filter(item => can(item.permission, 'read'));
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.group} style={{ marginBottom: 8 }}>
              <div className="nav-group-label">{group.group}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const hasAccess = can(item.permission, 'read');
                const isActive = location.pathname === item.path ||
                  (item.path !== '/' && location.pathname.startsWith(item.path));

                // Item inaccessible → grisé avec cadenas (pour les Managers)
                if (!hasAccess) {
                  return (
                    <div
                      key={item.path}
                      className="nav-link"
                      title={`${item.name} — Accès restreint (Admin RH uniquement)`}
                      style={{ opacity: 0.35, cursor: 'not-allowed', pointerEvents: 'none', position: 'relative' }}
                    >
                      <Icon size={18} className="nav-icon" />
                      <span className="nav-link-text">{item.name}</span>
                      <Lock size={12} style={{ marginLeft: 'auto', flexShrink: 0 }} />
                    </div>
                  );
                }

                // Item accessible
                const isReadOnly = !can(item.permission, 'write');
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={() => `nav-link${isActive ? ' active' : ''}`}
                    title={collapsed ? item.name : undefined}
                  >
                    <Icon size={18} className="nav-icon" />
                    <span className="nav-link-text">{item.name}</span>
                    {/* Badge "Lecture" pour les Managers sur certaines pages */}
                    {isReadOnly && !collapsed && (
                      <span style={{
                        marginLeft: 'auto', fontSize: 9, fontWeight: 600,
                        padding: '2px 5px', borderRadius: 4,
                        background: 'rgba(234,179,8,0.12)',
                        color: '#ca8a04', border: '1px solid rgba(202,138,4,0.2)',
                        flexShrink: 0,
                      }}>
                        VUE
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <button className="collapse-btn" onClick={onToggle}>
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          <span className="collapse-btn-text">Réduire</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;

import React, { createContext, useContext, useState, useCallback } from 'react';

// ============================================================
// Définition des rôles et de leurs permissions
// ============================================================
export const ROLES = {
  ADMIN_RH: 'admin_rh',
  MANAGER:  'manager',
};

// Matrice des permissions par rôle
const PERMISSIONS = {
  [ROLES.ADMIN_RH]: {
    dashboard:      { read: true,  write: true  },
    agents:         { read: true,  write: true  },
    evaluations:    { read: true,  write: true  },
    ecarts:         { read: true,  write: true  },
    postes:         { read: true,  write: true  },
    competences:    { read: true,  write: true  },
    conditions:     { read: true,  write: true  },
    matching:       { read: true,  write: true  },
    mobilite:       { read: true,  write: true  },
    plans:          { read: true,  write: true  },
    config_ia:      { read: true,  write: true  },
    mobilites_drh:  { read: true,  write: true  },
    rapports:       { read: true,  write: true  },
  },
  [ROLES.MANAGER]: {
    dashboard:      { read: true,  write: false },
    agents:         { read: true,  write: false },
    evaluations:    { read: true,  write: true  }, // Il doit pouvoir évaluer son équipe
    ecarts:         { read: false, write: false },
    postes:         { read: true,  write: false }, // Consultation uniquement
    competences:    { read: false, write: false }, // Bloqué
    conditions:     { read: false, write: false }, // Bloqué
    matching:       { read: false, write: false }, // Bloqué suite à demande utilisateur
    mobilite:       { read: true,  write: false }, // Consultation uniquement
    plans:          { read: true,  write: true  },
    config_ia:      { read: false, write: false }, // Bloqué
    mobilites_drh:  { read: false, write: false }, // Bloqué
    rapports:       { read: true,  write: false },
  },
};

// Utilisateurs de démonstration (simule SSO Nova RH)
export const DEMO_USERS = [
  {
    id: 1,
    nom: 'Administrateur RH',
    initiales: 'AR',
    role: ROLES.ADMIN_RH,
    departement: 'Direction des Ressources Humaines',
    email: 'admin.rh@sonelgaz.dz',
    password: 'admin123',
  },
  {
    id: 2,
    nom: 'Responsable',
    initiales: 'RE',
    role: ROLES.MANAGER,
    departement: 'Dept. Exploitation Réseau',
    email: 'responsable@sonelgaz.dz',
    password: 'manager123',
  },
];

// ============================================================
// Contexte React
// ============================================================
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);

  const login = useCallback((email, password) => {
    const found = DEMO_USERS.find(
      u => u.email === email && u.password === password
    );
    if (!found) throw new Error('Identifiants incorrects');
    const { password: _, ...safeUser } = found;
    setUser(safeUser);
    return safeUser;
  }, []);

  const logout = useCallback(() => setUser(null), []);

  const can = useCallback((resource, action = 'read') => {
    if (!user) return false;
    return PERMISSIONS[user.role]?.[resource]?.[action] ?? false;
  }, [user]);

  const getRoleLabel = useCallback(() => {
    if (!user) return '';
    return user.role === ROLES.ADMIN_RH ? 'Administrateur RH' : 'Responsable';
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, login, logout, can, getRoleLabel, ROLES }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

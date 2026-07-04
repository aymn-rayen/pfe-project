import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import './App.css';

// Lazy-loaded pages
const Dashboard     = lazy(() => import('./pages/Dashboard'));
const Agents        = lazy(() => import('./pages/Agents'));
const AgentDetail   = lazy(() => import('./pages/AgentDetail'));
const Evaluations   = lazy(() => import('./pages/Evaluations'));
const Ecarts        = lazy(() => import('./pages/Ecarts'));
const Competences   = lazy(() => import('./pages/Competences'));
const Postes        = lazy(() => import('./pages/Postes'));
const PosteDetail   = lazy(() => import('./pages/PosteDetail'));
const ConditionsPoste = lazy(() => import('./pages/ConditionsPoste'));
const Matching      = lazy(() => import('./pages/Matching'));
const Mobilite      = lazy(() => import('./pages/Mobilite'));
const Plans         = lazy(() => import('./pages/Plans'));

const PageLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', flexDirection: 'column', gap: 14, color: 'var(--text-muted)', fontSize: 14 }}>
    <div style={{ width: 32, height: 32, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    Chargement…
  </div>
);

// Wrapper qui gère l'authentification
const AppContent = () => {
  const { user } = useAuth();

  // Non connecté → Page de connexion
  if (!user) {
    return <LoginPage />;
  }

  // Connecté → Application principale
  return (
    <Layout>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/"                   element={<Dashboard />} />
          <Route path="/agents"             element={<Agents />} />
          <Route path="/agents/:matricule"  element={<AgentDetail />} />
          <Route path="/evaluations"        element={<Evaluations />} />
          <Route path="/ecarts"             element={<Ecarts />} />
          <Route path="/competences"        element={<Competences />} />
          <Route path="/postes"             element={<Postes />} />
          <Route path="/postes/:codeemplois" element={<PosteDetail />} />
          <Route path="/conditions-poste"   element={<ConditionsPoste />} />
          <Route path="/matching"           element={<Matching />} />
          <Route path="/mobilite"           element={<Mobilite />} />
          <Route path="/plans"              element={<Plans />} />
          <Route path="*"                   element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

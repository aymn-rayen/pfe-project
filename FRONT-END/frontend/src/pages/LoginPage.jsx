import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, DEMO_USERS } from '../context/AuthContext';
import { Shield, Eye, EyeOff, ChevronRight, Zap, Lock } from 'lucide-react';
import sonelgazLogo from '../assets/logo_sonelgaz.png';

const LoginPage = ({ onLogin }) => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await new Promise(r => setTimeout(r, 600)); // Simule latence SSO
      login(email, password);
      navigate('/', { replace: true }); // Toujours vers le Dashboard
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (user) => {
    setEmail(user.email);
    setPassword(user.password);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Inter', sans-serif",
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Animated background blobs */}
      <div style={{
        position: 'absolute', width: 600, height: 600, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%)',
        top: '-200px', left: '-100px', animation: 'float 8s ease-in-out infinite',
      }} />
      <div style={{
        position: 'absolute', width: 500, height: 500, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(139,92,246,0.1) 0%, transparent 70%)',
        bottom: '-150px', right: '-100px', animation: 'float 10s ease-in-out infinite reverse',
      }} />

      {/* Card principale */}
      <div style={{
        display: 'flex', gap: 0, borderRadius: 24, overflow: 'hidden',
        boxShadow: '0 30px 80px rgba(0,0,0,0.6)', 
        width: '100%', maxWidth: 840,
        margin: '20px 16px',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {/* Panneau gauche — Branding Nova RH */}
        <div style={{
          flex: '0 0 320px',
          background: 'linear-gradient(165deg, #1e3a8a 0%, #0f172a 100%)',
          padding: '40px 32px',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* Decorative orange glow */}
          <div style={{
            position: 'absolute', top: '-100px', right: '-100px', width: 200, height: 200,
            background: 'radial-gradient(circle, rgba(245,158,11,0.1) 0%, transparent 70%)',
            pointerEvents: 'none'
          }} />

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 36 }}>
              <div style={{ 
                background: '#fff', padding: '5px', borderRadius: '8px', 
                boxShadow: '0 4px 10px rgba(0,0,0,0.2)' 
              }}>
                <img src={sonelgazLogo} alt="Sonelgaz" style={{ height: 24, objectFit: 'contain' }} />
              </div>
              <div>
                <div style={{ color: '#fff', fontWeight: 800, fontSize: 14, lineHeight: 1, letterSpacing: '-0.02em' }}>Nova RH</div>
                <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: 600, textTransform: 'uppercase', marginTop: 3 }}>Sonelgaz Group</div>
              </div>
            </div>

            <h1 style={{ color: '#fff', fontSize: 24, fontWeight: 800, lineHeight: 1.1, marginBottom: 16, letterSpacing: '-0.03em' }}>
              Gestion des<br />
              <span style={{ background: 'linear-gradient(90deg, #fbbf24, #f59e0b)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Ressources Humaines
              </span>
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, lineHeight: 1.5 }}>
              Plateforme GPEC intelligente pour le pilotage stratégique des compétences.
            </p>
          </div>

          <div>
            <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16 }}>
              Modules de l'écosystème
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[
                { label: 'Paie', color: '#10b981', locked: false },
                { label: 'Congés', color: '#3b82f6', locked: false },
                { label: 'Formation', color: '#f59e0b', locked: false },
                { label: 'GPEC IA', color: '#f59e0b', locked: false, highlight: true },
                { label: 'Recrutement', color: '#94a3b8', locked: true },
                { label: 'Reporting', color: '#94a3b8', locked: true },
              ].map(m => (
                <div key={m.label} style={{
                  padding: '10px 12px', borderRadius: 10,
                  background: m.highlight
                    ? 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(251,191,36,0.1))'
                    : m.locked ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.05)',
                  border: m.highlight ? '1px solid rgba(245,158,11,0.4)' : '1px solid rgba(255,255,255,0.06)',
                  display: 'flex', alignItems: 'center', gap: 8, cursor: m.locked ? 'not-allowed' : 'default',
                  opacity: m.locked ? 0.4 : 1,
                }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: m.color }} />
                  <span style={{ color: m.highlight ? '#fde68a' : 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: m.highlight ? 700 : 500 }}>
                    {m.label}
                  </span>
                  {m.locked && <Lock size={10} style={{ marginLeft: 'auto', color: 'rgba(255,255,255,0.3)' }} />}
                  {m.highlight && <Zap size={10} style={{ marginLeft: 'auto', color: '#fbbf24' }} />}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Panneau droit — Formulaire */}
        <div style={{
          flex: 1, background: 'rgba(15, 23, 42, 0.98)',
          padding: '40px 44px',
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
        }}>
          <div style={{ marginBottom: 32 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Shield size={16} style={{ color: '#f59e0b' }} />
              <span style={{ color: '#f59e0b', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                Accès Authentifié
              </span>
            </div>
            <h2 style={{ color: '#fff', fontSize: 24, fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
              Connexion à GPEC
            </h2>
          </div>

          {/* Connexion rapide (démo) */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
              Profils de démonstration
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {DEMO_USERS.map(u => (
                <button key={u.id} onClick={() => quickLogin(u)} style={{
                  flex: 1, padding: '10px 14px', borderRadius: 12,
                  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                  cursor: 'pointer', textAlign: 'left', transition: 'all 0.3s',
                }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = '#f59e0b66'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{
                      width: 30, height: 30, borderRadius: '10px',
                      background: u.role === 'admin_rh' ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #6366f1, #4f46e5)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 11, fontWeight: 800, color: '#fff', flexShrink: 0,
                    }}>{u.initiales}</div>
                    <div>
                      <div style={{ color: '#fff', fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>{u.nom}</div>
                      <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: 600 }}>
                        {u.role === 'admin_rh' ? 'ADMIN RH' : 'RESPONSABLE'}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Formulaire */}
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 16 }}>
              <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: 600, display: 'block', marginBottom: 6, textTransform: 'uppercase' }}>
                Email Professionnel
              </label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="prenom.nom@sonelgaz.dz" required
                style={{
                  width: '100%', padding: '12px 14px', borderRadius: 10, boxSizing: 'border-box',
                  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff', fontSize: 13, outline: 'none',
                }}
              />
            </div>
            <div style={{ marginBottom: 24 }}>
              <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: 600, display: 'block', marginBottom: 6, textTransform: 'uppercase' }}>
                Mot de passe
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)} required
                  placeholder="••••••••"
                  style={{
                    width: '100%', padding: '12px 40px 12px 14px', borderRadius: 10, boxSizing: 'border-box',
                    background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
                    color: '#fff', fontSize: 13, outline: 'none',
                  }}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} style={{
              width: '100%', padding: '13px', borderRadius: 12,
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              border: 'none', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              boxShadow: '0 8px 20px rgba(245,158,11,0.2)',
            }}>
              {loading ? 'Vérification…' : 'Se connecter via Nova RH'}
              {!loading && <ChevronRight size={16} />}
            </button>
          </form>

          <div style={{ marginTop: 32, textAlign: 'center' }}>
            <span style={{ color: 'rgba(255,255,255,0.2)', fontSize: 12, fontWeight: 500 }}>
              Système de Gestion GPEC • Sonelgaz © 2024
            </span>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-20px); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default LoginPage;

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import CircularProgress from './CircularProgress';
import { Settings, CheckCircle2, ArrowDownCircle, ArrowRight } from 'lucide-react';

const MatchingSimulator = ({ agent, poste, onClose }) => {
  const [method, setMethod] = useState('cosinus');

  // État local pour le simulateur (mocking les valeurs de l'agent)
  const [agentValues, setAgentValues] = useState({
    diplome: 'Licence',
    anciennete: 5,
    tempsPoste: 2,
    age: 38
  });

  // Conditions requises du poste mockées pour l'instant
  const requiredConditions = {
    diplome: 'Licence',
    anciennete: 3,
    tempsPoste: 2,
    age: 45
  };

  const handleChange = (field, value) => {
    setAgentValues({ ...agentValues, [field]: value });
  };

  return (
    <motion.div 
      initial={{ x: 50, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 50, opacity: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="glass-panel" 
      style={{ padding: '2rem', display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <span className="text-muted" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>Méthode de calcul</span>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button 
              className={`btn ${method === 'cosinus' ? 'btn-primary' : ''}`}
              onClick={() => setMethod('cosinus')}
              style={{ padding: '0.5rem 1rem' }}
            >
              Similarité Cosinus
            </button>
            <button 
              className={`btn ${method === 'pondere' ? 'btn-primary' : ''}`}
              onClick={() => setMethod('pondere')}
              style={{ padding: '0.5rem 1rem' }}
            >
              Score pondéré
            </button>
          </div>
        </div>
        <button className="btn-icon" onClick={onClose} title="Fermer le simulateur">
          <ArrowRight size={20} />
        </button>
      </div>

      {/* Grid pour les deux blocs */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '1.5rem', alignItems: 'stretch', flex: 1 }}>
        
        {/* PHASE 1 */}
        <div style={{ border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', background: 'var(--bg-card)', display: 'flex', flexDirection: 'column' }}>
          <h3 className="text-muted" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1.5rem' }}>
            Phase 1 — Conditions d'éligibilité
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', flex: 1 }}>
            
            {/* Condition 1: Diplôme */}
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '1rem', alignItems: 'center', borderBottom: '1px solid var(--border-glass)', paddingBottom: '1rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }}></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 500 }}>Diplôme minimum</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>Requis: <strong>{requiredConditions.diplome}</strong></span>
                  <select 
                    className="form-control" 
                    style={{ width: 'auto', padding: '0.3rem 0.6rem', height: 'auto', minHeight: 'unset' }}
                    value={agentValues.diplome}
                    onChange={(e) => handleChange('diplome', e.target.value)}
                  >
                    <option value="Bac">Bac</option>
                    <option value="Licence">Licence</option>
                    <option value="Master">Master</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Condition 2: Ancienneté */}
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '1rem', alignItems: 'center', borderBottom: '1px solid var(--border-glass)', paddingBottom: '1rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }}></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 500 }}>Ancienneté (ans)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>Requis: <strong>{requiredConditions.anciennete}</strong></span>
                  <input 
                    type="number"
                    className="form-control" 
                    style={{ width: '60px', padding: '0.3rem 0.5rem', textAlign: 'center', height: 'auto', minHeight: 'unset' }}
                    value={agentValues.anciennete}
                    onChange={(e) => handleChange('anciennete', Number(e.target.value))}
                  />
                </div>
              </div>
            </div>

            {/* Condition 3: Temps sur poste actuel */}
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '1rem', alignItems: 'center', borderBottom: '1px solid var(--border-glass)', paddingBottom: '1rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }}></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 500 }}>Temps sur poste actuel (ans)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>Requis: <strong>{requiredConditions.tempsPoste}</strong></span>
                  <input 
                    type="number"
                    className="form-control" 
                    style={{ width: '60px', padding: '0.3rem 0.5rem', textAlign: 'center', height: 'auto', minHeight: 'unset' }}
                    value={agentValues.tempsPoste}
                    onChange={(e) => handleChange('tempsPoste', Number(e.target.value))}
                  />
                </div>
              </div>
            </div>

            {/* Condition 4: Âge max */}
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '1rem', alignItems: 'center' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }}></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 500 }}>Âge max autorisé</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>Requis: <strong>{requiredConditions.age}</strong></span>
                  <input 
                    type="number"
                    className="form-control" 
                    style={{ width: '60px', padding: '0.3rem 0.5rem', textAlign: 'center', height: 'auto', minHeight: 'unset' }}
                    value={agentValues.age}
                    onChange={(e) => handleChange('age', Number(e.target.value))}
                  />
                </div>
              </div>
            </div>

          </div>
          
          <div style={{ marginTop: 'auto', paddingTop: '1.5rem', textAlign: 'left' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: 500 }}>
              Modifiez les valeurs de l'agent pour tester l'éligibilité
            </span>
          </div>
        </div>

        {/* CERCLE CENTRAL POUR FLUX */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: '3rem' }}>
          <div style={{ 
            width: 40, 
            height: 40, 
            borderRadius: '50%', 
            background: 'var(--bg-card)', 
            border: '1px solid var(--border-glass)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
            zIndex: 10
          }}>
            <ArrowRight size={20} color="var(--text-muted)" />
          </div>
        </div>

        {/* PHASE 2: RESULTAT */}
        <div style={{ border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', background: 'var(--bg-card)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h3 className="text-muted" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2rem', width: '100%' }}>
            Résultat du matching
          </h3>

          <CircularProgress 
            percentage={98} 
            size={140} 
            strokeWidth={12} 
            progressColor="var(--success)" 
          />

          <div style={{ marginTop: '1.5rem', marginBottom: '2rem' }}>
            <span className="chip" style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', border: 'none', padding: '0.5rem 1rem', fontSize: '0.9rem', fontWeight: 600 }}>
              Fortement compatible
            </span>
          </div>

          <div style={{ 
              background: 'rgba(16, 185, 129, 0.08)', 
              borderRadius: 'var(--radius-md)', 
              padding: '1.25rem',
              borderLeft: '4px solid var(--success)',
              width: '100%',
              marginTop: 'auto'
          }}>
            <h4 style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--success)', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Analyse XAI</h4>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: 1.6, margin: 0 }}>
              L'agent est fortement compatible mais nécessite un renforcement sur : 
              <strong> Python</strong> (niveau 3 → 4 requis), 
              <strong> Gestion d'équipe</strong> (niveau 1 → 2 requis), 
              <strong> Analyse de données</strong> (niveau 2 → 3 requis).
            </p>
          </div>

        </div>

      </div>
    </motion.div>
  );
};

export default MatchingSimulator;

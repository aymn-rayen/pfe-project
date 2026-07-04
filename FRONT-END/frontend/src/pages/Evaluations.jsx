import React, { useState, useMemo, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAgents } from '../hooks/useAgents';
import { useCompetences } from '../hooks/useCompetences';
import { useCreateEvaluation, useCalculateGaps, useEvaluations, useUpdateEvaluation, useDeleteEvaluation } from '../hooks/useEvaluations';
import { useJobRequirements } from '../hooks/usePostes';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, User, ClipboardCheck, ChevronRight, ChevronLeft, 
  Target, ShieldCheck, CheckCircle2, AlertTriangle, History, 
  Trash2, CheckCircle, X, Users, Star, Calendar, ArrowRight, Award
} from 'lucide-react';
import AgentRadarChart from '../components/charts/AgentRadarChart';
import { useToast } from '../components/ui/Toast/useToast';
import { useConfirm } from '../components/ui/ConfirmModal/useConfirm';
import { SkeletonTableRow } from '../components/ui/Skeleton/Skeleton';
import EmptyState from '../components/ui/EmptyState/EmptyState';

const STEPS = [
  { id: 1, label: 'Sélection Agent', icon: User },
  { id: 2, label: 'Grille d\'Évaluation', icon: Award },
  { id: 3, label: 'Analyse & Résultats', icon: ShieldCheck },
];

const LevelLegend = () => (
  <div className="card" style={{ 
    marginBottom: 20, 
    padding: '12px 20px', 
    background: 'rgba(30,74,127,0.03)', 
    border: '1px dashed var(--primary-mid)',
    borderRadius: 'var(--r-lg)'
  }}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20 }}>
      {[
        { n: 1, label: 'Absente', desc: 'Ne possède pas', color: '#94a3b8' },
        { n: 2, label: 'À développer', desc: 'Possède en partie', color: '#fb923c' },
        { n: 3, label: 'À parfaire', desc: 'Possède presque totalement', color: '#38bdf8' },
        { n: 4, label: 'Acquise', desc: 'Possède la compétence', color: '#10b981' },
      ].map(lv => (
        <div key={lv.n} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ 
            width: 26, height: 26, borderRadius: '50%', 
            background: lv.color, color: 'white', 
            display: 'flex', alignItems: 'center', justifyContent: 'center', 
            fontSize: 13, fontWeight: 800, flexShrink: 0,
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}>{lv.n}</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-1)', lineHeight: 1.2 }}>{lv.label}</div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', fontStyle: 'italic' }}>{lv.desc}</div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const Evaluations = () => {
  const location = useLocation();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin_rh';
  // --- États ---
  const [step, setStep] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [evaluator, setEvaluator] = useState('');
  const [notes, setNotes] = useState({});
  const [activeEvalId, setActiveEvalId] = useState(null);

  // --- Hooks Données ---
  const [historyPage, setHistoryPage] = useState(1);
  const historyLimit = 10;
  const historySkip = (historyPage - 1) * historyLimit;

  const { data: searchResults = [], isLoading: searching } = useAgents(searchTerm);
  const { data: allAgents = [] } = useAgents(''); 
  const { data: allCompetences = [] } = useCompetences();
  const { data: allHistoryData, isLoading: loadingHistory } = useEvaluations(historySkip, historyLimit);
  const allHistory = allHistoryData?.items || [];
  const totalHistory = allHistoryData?.total || 0;
  const totalHistoryPages = Math.ceil(totalHistory / historyLimit);
  const { data: jobRequirements = [], isLoading: loadingRequirements } = useJobRequirements(selectedAgent?.emploi);

  const competencesToEvaluate = useMemo(() => {
    if (!jobRequirements || jobRequirements.length === 0) return [];
    return jobRequirements.map(req => req.competence).filter(Boolean);
  }, [jobRequirements]);

  const createEvalMigration = useCreateEvaluation();
  const calculateGapsMutation = useCalculateGaps();
  const updateEvalMutation = useUpdateEvaluation();
  const deleteEvalMutation = useDeleteEvaluation();

  // Gestion de la sélection automatique depuis le profil agent
  useEffect(() => {
    if (location.state?.createFor && allAgents.length > 0) {
      const agent = allAgents.find(a => a.matricule === location.state.createFor);
      if (agent) {
        setSelectedAgent(agent);
        // On peut même passer direct à l'étape 2 pour fluidifier
        // setStep(2); 
      }
    }
  }, [location.state, allAgents]);

  // --- Logique Métier ---
  const handleSelectAgent = (agent) => {
    setSelectedAgent(agent);
    setSearchTerm('');
    // On ne change pas d'étape direct, on laisse l'utilisateur confirmer avec le bouton "Continuer"
  };

  const handleNoteChange = (compId, value) => {
    setNotes(prev => ({ ...prev, [compId]: value }));
  };

  const handleValidate = async () => {
    if (!selectedAgent || !evaluator) return;

    const payload = {
      matricule: selectedAgent.matricule,
      date_eval: new Date().toISOString().split('T')[0],
      evaluateur: evaluator,
      details: Object.entries(notes).map(([id, note]) => ({
        competence_id: parseInt(id),
        niveau_obtenu: note
      }))
    };

    try {
      const newEval = await createEvalMigration.mutateAsync(payload);
      setActiveEvalId(newEval.id);
      await calculateGapsMutation.mutateAsync(newEval.id);
      toast.success(`Évaluation enregistrée pour ${selectedAgent.nom} ${selectedAgent.prenom}`);
      setStep(3);
    } catch (err) {
      toast.error("Évaluation : " + (err.response?.data?.detail || err.message));
    }
  };

  // --- Data for Results ---
  const currentEvalWithGaps = useMemo(() => {
    if (!activeEvalId || !allHistory) return null;
    return allHistory.find(e => e.id === activeEvalId);
  }, [activeEvalId, allHistory]);

  const radarData = useMemo(() => {
    if (!currentEvalWithGaps || !currentEvalWithGaps.ecarts) return [];
    return currentEvalWithGaps.ecarts.map(ecart => {
      const comp = allCompetences.find(c => c.id === ecart.competence_id);
      return {
        subject: comp?.libelle || `C${ecart.competence_id}`,
        B: ecart.niveau_requis,
        A: ecart.niveau_actuel,
        fullMark: 4
      };
    });
  }, [currentEvalWithGaps, allCompetences]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ClipboardCheck size={22} className="title-icon" /> Module d'Évaluation GPEC</h1>
          <p className="page-subtitle">Évaluer les compétences des collaborateurs et identifier les écarts de performance</p>
        </div>
      </div>

      {/* Level Legend */}
      <LevelLegend />

      {/* Modern Stepper */}
      <div className="stepper">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isActive = step === s.id;
          const isDone = step > s.id;
          return (
            <div key={s.id} className={`step ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}>
              <div className="step-circle">
                {isDone ? <CheckCircle size={18} /> : <span>{s.id}</span>}
              </div>
              <div className="step-label">{s.label}</div>
            </div>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* ÉTAPE 1: SÉLECTION AGENT */}
        {step === 1 && (
          <motion.div 
            key="step1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 350px', gap: 24, alignItems: 'start' }}>
               <div className="card">
                 <div className="card-header">
                   <span className="card-title"><User size={16} /> Rechercher un agent</span>
                 </div>
                 <div className="card-body">
                   <div className="form-group" style={{ position: 'relative' }}>
                     <label className="form-label">Nom, Prénom ou Matricule</label>
                     <div className="search-box" style={{ width: '100%' }}>
                        <Search size={16} className="search-icon" />
                        <input 
                          type="text" 
                          className="search-input" 
                          style={{ height: '44px', fontSize: '14px' }}
                          placeholder="Ex: 2712392, Mohamed..." 
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                          <button style={{ position:'absolute', right:12, background:'none', border:'none', cursor:'pointer', color:'var(--text-3)' }} onClick={() => setSearchTerm('')}>
                            <X size={16} />
                          </button>
                        )}
                     </div>

                     <AnimatePresence>
                       {searchTerm.length > 1 && (
                         <motion.div 
                           initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
                           style={{ 
                             position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, marginTop: 8,
                             background: 'var(--surface)', border: '1px solid var(--border)',
                             borderRadius: 'var(--r-md)', overflow: 'hidden', boxShadow: 'var(--shadow-xl)',
                             maxHeight: 300, overflowY: 'auto'
                           }}
                         >
                           {searching ? (
                             <div className="loading-overlay" style={{ minHeight: 100 }}><div className="spinner" /></div>
                           ) : searchResults.length > 0 ? (
                             searchResults.map(agent => (
                               <div 
                                 key={agent.matricule} 
                                 onClick={() => handleSelectAgent(agent)} 
                                 style={{ 
                                   padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid var(--border)',
                                   display: 'flex', alignItems: 'center', gap: 12, transition: 'background 0.2s' 
                                 }}
                                 onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--gray-50)'}
                                 onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                               >
                                 <div className="avatar avatar-sm" style={{ background: 'var(--accent)', color: '#fff' }}>
                                   {agent.nom[0]}{agent.prenom[0]}
                                 </div>
                                 <div style={{ flex: 1 }}>
                                   <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-1)' }}>{agent.nom} {agent.prenom}</div>
                                   <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Matricule: {agent.matricule}</div>
                                 </div>
                                 <span className="badge badge-primary">{agent.libelleemplois_ar ? 'Active' : 'N/A'}</span>
                               </div>
                             ))
                           ) : (
                             <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>Aucun résultat trouvé.</div>
                           )}
                         </motion.div>
                       )}
                     </AnimatePresence>
                   </div>

                   <div className="divider" style={{ margin: '24px 0' }} />

                   <div className="form-group">
                     <label className="form-label">Sélection directe dans la liste</label>
                     <select 
                       className="form-select" 
                       style={{ height: '44px' }}
                       onChange={(e) => {
                         const agent = allAgents.find(a => a.matricule === e.target.value);
                         if (agent) handleSelectAgent(agent);
                       }}
                       value={selectedAgent ? selectedAgent.matricule : ""}
                     >
                       <option value="" disabled>-- Choisir un collaborateur --</option>
                       {allAgents.map(agent => (
                         <option key={agent.matricule} value={agent.matricule}>
                           {agent.nom} {agent.prenom} ({agent.matricule})
                         </option>
                       ))}
                     </select>
                   </div>
                 </div>
               </div>

               {/* Design Pro pour l'agent sélectionné */}
               <div>
                 <AnimatePresence mode="wait">
                   {selectedAgent ? (
                     <motion.div 
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        className="card" style={{ border: '2px solid var(--accent)', boxShadow: 'var(--shadow-lg)' }}
                     >
                       <div className="card-header" style={{ background: 'var(--info-bg)', borderBottomColor: 'var(--info-border)' }}>
                         <span className="card-title" style={{ color: 'var(--accent)' }}><Star size={14} /> Agent Sélectionné</span>
                       </div>
                       <div className="card-body" style={{ textAlign: 'center', padding: '32px 24px' }}>
                          <div className="avatar avatar-xl" style={{ margin: '0 auto 16px', border: '4px solid var(--surface)', boxShadow: 'var(--shadow-md)' }}>
                            {selectedAgent.nom[0]}{selectedAgent.prenom[0]}
                          </div>
                          <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-1)', marginBottom: 4 }}>
                            {selectedAgent.nom} {selectedAgent.prenom}
                          </h3>
                          <div className="badge badge-slate" style={{ marginBottom: 16 }}>
                            Matricule: {selectedAgent.matricule}
                          </div>
                          <div style={{ background: 'var(--gray-50)', padding: '12px', borderRadius: 'var(--r-md)', border: '1px solid var(--border)', textAlign: 'left', marginBottom: 24 }}>
                             <div style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Emploi actuel</div>
                             <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-2)' }}>{selectedAgent.libelleemploi || 'Ingénieur d\'État G4'}</div>
                          </div>
                          <button 
                            className="btn btn-primary w-full" 
                            style={{ padding: '12px' }}
                            onClick={() => setStep(2)}
                          >
                            Lancer la notation <ChevronRight size={18} />
                          </button>
                       </div>
                     </motion.div>
                   ) : (
                     <div className="card" style={{ borderStyle: 'dashed', background: 'transparent' }}>
                        <div className="empty-state">
                           <Users size={40} className="empty-icon" />
                           <div className="empty-title">Aucun agent sélectionné</div>
                           <div className="empty-desc">Recherchez ou sélectionnez un collaborateur pour commencer l'évaluation.</div>
                        </div>
                     </div>
                   )}
                 </AnimatePresence>
               </div>
            </div>

            {/* Historique rapide */}
            <div className="card" style={{ marginTop: 32 }}>
              <div className="card-header">
                <span className="card-title"><History size={16} /> Historique des Évaluations</span>
              </div>
              <div className="table-container" style={{ border: 'none', borderRadius: 0, maxHeight: '400px', overflowY: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Collaborateur</th>
                      <th>Date</th>
                      <th>Évaluateur</th>
                      <th>Statut</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingHistory ? (
                      Array(4).fill(0).map((_, i) => <SkeletonTableRow key={i} columns={5} />)
                    ) : allHistory.length > 0 ? allHistory.map(evalItem => (
                      <tr key={evalItem.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{evalItem.agent?.nom} {evalItem.agent?.prenom}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{evalItem.matricule}</div>
                        </td>
                        <td>{new Date(evalItem.date_eval).toLocaleDateString()}</td>
                        <td style={{ fontSize: 13 }}>{evalItem.evaluateur || 'Admin'}</td>
                        <td>
                          <span className={`badge ${evalItem.statut === 'Confirmé' ? 'badge-green' : 'badge-amber'}`}>
                           {evalItem.statut || 'Brouillon'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button className="btn btn-sm btn-ghost" onClick={() => {
                                setSelectedAgent({ matricule: evalItem.matricule, nom: evalItem.agent?.nom, prenom: evalItem.agent?.prenom });
                                setActiveEvalId(evalItem.id);
                                setStep(3);
                              }}
                            >
                              Détails
                            </button>
                            
                            {isAdmin && (
                              <button 
                                className="btn btn-sm btn-ghost" 
                                style={{ color: 'var(--danger)', padding: '6px' }}
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: 'Supprimer cette évaluation ?',
                                    message: 'Les scores de compétences de cet agent seront effacés définitivement.',
                                    confirmLabel: 'Supprimer',
                                    variant: 'danger',
                                  });
                                  if (!ok) return;
                                  try {
                                    await deleteEvalMutation.mutateAsync(evalItem.id);
                                    toast.success('Évaluation supprimée');
                                  } catch (err) {
                                    toast.error('Erreur : ' + err.message);
                                  }
                                }}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={5}>
                        <EmptyState icon={History} title="Aucun historique" description="Aucune évaluation enregistrée pour le moment." />
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              {totalHistory > 0 && (
                <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', background: 'var(--bg-slate)', borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }}>
                  <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
                    Affichage de {historySkip + 1} à {Math.min(historySkip + historyLimit, totalHistory)} sur {totalHistory} évaluations
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-sm" disabled={historyPage === 1} onClick={() => setHistoryPage(p => p - 1)}>Précédent</button>
                    <span style={{ fontSize: 13, alignSelf: 'center', padding: '0 8px', fontWeight: 600 }}>Page {historyPage} / {totalHistoryPages || 1}</span>
                    <button className="btn btn-sm" disabled={historyPage === totalHistoryPages || totalHistoryPages === 0} onClick={() => setHistoryPage(p => p + 1)}>Suivant</button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* ÉTAPE 2: GRILLE DE NOTATION */}
        {step === 2 && (
          <motion.div 
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="avatar avatar-sm">{selectedAgent?.nom[0]}{selectedAgent?.prenom[0]}</div>
                  <div>
                    <span className="card-title">Grille de Notation : {selectedAgent?.nom} {selectedAgent?.prenom}</span>
                    <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{selectedAgent?.matricule}</div>
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0, width: '280px' }}>
                  <input type="text" className="form-input" placeholder="Nom de l'évaluateur..." value={evaluator} onChange={e => setEvaluator(e.target.value)} />
                </div>
              </div>
              <div className="table-container" style={{ border: 'none', borderRadius: 0, maxHeight: '550px' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Compétence GPEC</th>
                      <th style={{ textAlign: 'center', width: '300px' }}>Niveau Observé</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingRequirements && step === 2 ? (
                      <tr><td colSpan={2} style={{ textAlign: 'center', padding: '30px' }}><div className="spinner" /> Chargement des prérequis du poste...</td></tr>
                    ) : competencesToEvaluate.length === 0 ? (
                      <tr>
                        <td colSpan={2}>
                          <div className="empty-state">
                            <AlertTriangle size={36} className="empty-state-icon" style={{ color: 'var(--amber)' }} />
                            <div className="empty-state-title">Aucune compétence requise</div>
                            <div className="empty-state-desc">Le poste actuel de cet agent ({selectedAgent?.emploi}) ne possède aucune compétence requise configurée dans le référentiel GPEC. Veuillez d'abord définir les prérequis du poste.</div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      competencesToEvaluate.map(comp => (
                        <tr key={comp.id}>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-1)' }}>{comp.libelle}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>{comp.categorie?.libelle || 'Compétence'}</div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                              {[1, 2, 3, 4].map(v => (
                                <button 
                                  key={v}
                                  className={`btn ${notes[comp.id] === v ? 'btn-primary' : ''}`}
                                  onClick={() => handleNoteChange(comp.id, v)}
                                  style={{ width: '38px', height: '38px', padding: 0, borderRadius: '50%', fontWeight: 700 }}
                                >
                                  {v}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="card-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <button className="btn" onClick={() => setStep(1)}><ChevronLeft size={16} /> Retour</button>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button 
                    className="btn btn-primary" 
                    disabled={!evaluator || Object.keys(notes).length === 0 || createEvalMigration.isPending}
                    onClick={async () => {
                      try {
                        await handleValidate();
                        toast.success('Évaluation enregistrée avec succès !');
                      } catch (err) {
                        toast.error('Erreur lors de l\'enregistrement');
                      }
                    }}
                  >
                    {createEvalMigration.isPending ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <><Target size={16} /> Finaliser l'évaluation</>}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ÉTAPE 3: RÉSULTATS */}
        {step === 3 && currentEvalWithGaps && (
          <motion.div 
            key="step3"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 24 }}>
               <div className="card">
                 <div className="card-header">
                   <span className="card-title"><ShieldCheck size={16} /> Analyse des Écarts (Skill Gaps)</span>
                 </div>
                 <div className="card-body">
                   <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
                     <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setStep(1); setSelectedAgent(null); setNotes({}); setEvaluator(''); }}>Nouvelle Évaluation</button>
                      {isAdmin ? (
                        <button 
                          className="btn btn-success" 
                          style={{ flex: 1 }}
                          onClick={async () => {
                            if (activeEvalId) {
                              try {
                                await updateEvalMutation.mutateAsync({ id: activeEvalId, data: { statut: 'Confirmé' } });
                                toast.success('Évaluation confirmée avec succès !');
                              } catch (err) {
                                toast.error('Erreur lors de la confirmation');
                              }
                              setStep(1);
                              setSelectedAgent(null);
                              setNotes({});
                            }
                          }}
                        >
                          <CheckCircle size={16} /> Valider Officiellement
                        </button>
                      ) : (
                        <button 
                          className="btn btn-outline" 
                          style={{ flex: 1 }}
                          onClick={() => {
                            setStep(1);
                            setSelectedAgent(null);
                            setNotes({});
                            setEvaluator('');
                          }}
                        >
                          Terminer
                        </button>
                      )}
                   </div>

                   <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {currentEvalWithGaps.ecarts?.length > 0 ? currentEvalWithGaps.ecarts.map(ecart => {
                        const comp = allCompetences.find(c => c.id === ecart.competence_id);
                        const isPositive = ecart.ecart >= 0;
                        return (
                          <div key={ecart.id} style={{ 
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                            padding: '16px', borderRadius: 'var(--r-md)', 
                            background: isPositive ? 'var(--success-bg)' : 'var(--danger-bg)', 
                            border: `1px solid ${isPositive ? 'var(--success-border)' : 'var(--danger-border)'}` 
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                              {isPositive ? <CheckCircle2 size={24} color="var(--success)" /> : <AlertTriangle size={24} color="var(--danger)" />}
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13.5, color: isPositive ? 'var(--success)' : 'var(--danger)' }}>{comp?.libelle}</div>
                                <div style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 2 }}>Requis: {ecart.niveau_requis} | Obtenu: <strong>{ecart.niveau_actuel}</strong></div>
                              </div>
                            </div>
                            <div style={{ fontWeight: 900, fontSize: 20, color: isPositive ? 'var(--success)' : 'var(--danger)', width: 60, textAlign: 'right' }}>
                              {isPositive ? (ecart.ecart === 0 ? "✓" : `+${ecart.ecart}`) : ecart.ecart}
                            </div>
                          </div>
                        );
                      }) : <div className="empty-state"><p>Aucun écart calculable.</p></div>}
                   </div>
                 </div>
               </div>

               <div className="card">
                 <div className="card-header">
                   <span className="card-title">Profil de Compétences (Radar)</span>
                 </div>
                 <div className="card-body">
                    <AgentRadarChart data={radarData} />
                    <div className="alert alert-info" style={{ marginTop: 24 }}>
                      <Target size={18} className="alert-icon" />
                      <div>
                        <div className="alert-title">Interprétation</div>
                        <p className="alert-desc">La ligne pointillée rouge représente l'attendu de l'emploi GPEC. La zone bleue représente le profil réel.</p>
                      </div>
                    </div>
                 </div>
               </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Evaluations;

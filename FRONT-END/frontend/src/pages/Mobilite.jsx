import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowRightLeft, Search, Briefcase, Zap, User, Users, ChevronRight, X, 
  Clock, CheckCircle, XCircle, Filter, Calendar, ClipboardCheck, ShieldCheck, AlertTriangle, Send
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAgents } from '../hooks/useAgents';
import api from '../api/api';
import { SkeletonCard } from '../components/ui/Skeleton/Skeleton';
import EmptyState from '../components/ui/EmptyState/EmptyState';
import { useToast } from '../components/ui/Toast/useToast';
import { useConfirm } from '../components/ui/ConfirmModal/useConfirm';
import { useAuth } from '../context/AuthContext';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download } from 'lucide-react';

const ScoreRing = ({ score }) => {
  const color = (score || 0) >= 80 ? '#059669' : (score || 0) >= 60 ? '#D97706' : '#DC2626';
  const r = 26;
  const circum = 2 * Math.PI * r;
  const filled = ((score || 0) / 100) * circum;
  return (
    <div style={{ position: 'relative', display:'inline-flex', alignItems:'center', justifyContent:'center', width:68, height:68, flexShrink:0 }}>
      <svg width={68} height={68} viewBox="0 0 68 68">
        <circle cx={34} cy={34} r={r} fill="none" stroke="var(--border)" strokeWidth={5} />
        <circle cx={34} cy={34} r={r} fill="none" stroke={color} strokeWidth={5}
          strokeDasharray={`${filled} ${circum}`}
          strokeLinecap="round"
          transform="rotate(-90 34 34)"
          style={{ transition: 'stroke-dasharray 0.6s ease' }}
        />
      </svg>
      <div style={{ position:'absolute', fontSize:15, fontWeight:900, color, letterSpacing:'-0.05em' }}>{score || 0}%</div>
    </div>
  );
};

const Mobilite = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { user, ROLES } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN_RH || user?.role === 'admin_rh';

  const [activeTab, setActiveTab] = useState('simulation'); // 'simulation' | 'validation'

  // --- STATE: SIMULATION ---
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [matchResults, setMatchResults] = useState([]);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showProposeForm, setShowProposeForm] = useState(false);
  const [voeuForm, setVoeuForm] = useState({ priorite: 1, commentaire: '' });
  const { data: searchResults = [], isLoading: searching } = useAgents(searchTerm);

  // --- STATE: VALIDATION (DRH ONLY) ---
  const [voeux, setVoeux] = useState([]);
  const [historique, setHistorique] = useState([]);
  const [loadingVoeux, setLoadingVoeux] = useState(false);
  const [loadingHist, setLoadingHist] = useState(false);
  const [filter, setFilter] = useState('all'); // all, en_attente, valide, refuse

  // --- ACTIONS: SIMULATION ---
  const handleSelectAgent = async (agent) => {
    setSelectedAgent(agent);
    setSearchTerm('');
    setLoadingMatch(true);
    try {
      const response = await api.get(`/matching/agent/${agent.matricule}`);
      const data = Array.isArray(response.data) ? response.data : [];
      
      const results = data.map(r => ({
        ...r,
        score: r.score_weighted || 0,
        score_sf: r.score_sf || 0,
        ecarts: r.motifs_rejet?.length || 0,
        libellelongemplois: r.libelle_poste || 'Poste inconnu',
        codeemplois: r.code_poste
      })).sort((a, b) => b.score - a.score);
      setMatchResults(results);
    } catch (error) {
      toast.error("Erreur de calcul.");
    } finally {
      setLoadingMatch(false);
    }
  };

  const handleSubmitVoeu = async () => {
    try {
      const res = await api.post('/mobilites/voeux', {
        matricule: selectedAgent.matricule,
        code_poste: selectedAnalysis.codeemplois,
        date_voeu: new Date().toISOString().split('T')[0],
        priorite: Number(voeuForm.priorite),
        commentaire: voeuForm.commentaire || "",
        initiateur: isAdmin ? "Admin" : "Manager"
      });
      
      if (isAdmin) {
        // Validation automatique pour le DRH
        await api.post(`/mobilites/valider/${res.data.id}`);
        toast.success('Mobilité affectée et validée avec succès !');
        fetchVoeux(); // Refresh admin table
        fetchHistorique();
      } else {
        toast.success('Demande de mobilité soumise avec succès !');
      }

      setShowProposeForm(false);
      setIsModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erreur lors de la soumission de la demande.");
    }
  };

  const handleDownloadMatchingPDF = () => {
    if (!selectedAgent || matchResults.length === 0) return;

    const doc = new jsPDF();
    
    // Titre
    doc.setFontSize(18);
    doc.setTextColor(41, 128, 185);
    doc.text(`Analyse de Mobilité : ${selectedAgent.prenom} ${selectedAgent.nom}`, 14, 20);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Matricule: ${selectedAgent.matricule}`, 14, 28);
    doc.text(`Poste Actuel: ${selectedAgent.libelleemploi || 'Non renseigné'}`, 14, 34);
    doc.text(`Généré le: ${new Date().toLocaleString()}`, 14, 40);
    
    // Tableau
    const tableColumn = ["Poste Cible", "Code", "Total", "SF", "SE", "S", "Éligibilité"];
    const tableRows = [];

    matchResults.forEach(r => {
      const row = [
        r.libellelongemplois || r.code_poste,
        r.code_poste,
        `${Math.round(r.score_weighted || 0)}%`,
        `${Math.round(r.score_sf || 0)}%`,
        `${Math.round(r.score_se || 0)}%`,
        `${Math.round(r.score_s || 0)}%`,
        r.status === "eligible" ? "✓ CONFORME" : "✘ NON CONFORME"
      ];
      tableRows.push(row);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 46,
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 3 }
    });

    doc.save(`Mobilité_${selectedAgent.matricule}.pdf`);
  };

  // --- ACTIONS: VALIDATION ---
  const fetchVoeux = async () => {
    if (!isAdmin) return;
    setLoadingVoeux(true);
    try {
      const res = await api.get('/mobilites/voeux');
      setVoeux(res.data);
    } catch (err) {
      toast.error("Erreur lors de la récupération des voeux");
    } finally {
      setLoadingVoeux(false);
    }
  };

  const fetchHistorique = async () => {
    if (!isAdmin) return;
    setLoadingHist(true);
    try {
      const res = await api.get('/mobilites/historique');
      setHistorique(res.data);
    } catch (err) {
      toast.error("Erreur lors de la récupération de l'historique");
    } finally {
      setLoadingHist(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      if (activeTab === 'validation') fetchVoeux();
      if (activeTab === 'historique') fetchHistorique();
    }
  }, [isAdmin, activeTab]);

  const handleDecision = async (id, decision) => {
    const action = decision === 'Validé' ? 'approuver' : 'rejeter';
    const ok = await confirm({
      title: `${action.charAt(0).toUpperCase() + action.slice(1)} cette mobilité ?`,
      message: `Voulez-vous vraiment ${action} cette proposition de mouvement ?`,
      confirmLabel: decision === 'Validé' ? 'Confirmer' : 'Rejeter',
      variant: decision === 'Validé' ? 'success' : 'danger'
    });

    if (!ok) return;

    try {
      if (decision === 'Validé') {
        await api.post(`/mobilites/valider/${id}`);
      } else {
        await api.post(`/mobilites/refuser/${id}`);
      }
      toast.success(`Décision enregistrée : ${decision}`);
      fetchVoeux();
    } catch (err) {
      toast.error("Erreur lors de l'enregistrement de la décision");
    }
  };

  const filteredVoeux = voeux.filter(v => {
    if (filter === 'all') return true;
    if (filter === 'en_attente') return !v.statut || v.statut === 'En attente';
    return v.statut === (filter === 'valide' ? 'Validé' : 'Refusé');
  });

  return (
    <div style={{ padding: '20px' }}>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title"><ArrowRightLeft size={22} className="title-icon" /> Gestion de la Mobilité</h1>
          <p className="page-subtitle">Matching de profil et suivi des trajectoires de mobilité interne</p>
        </div>
      </div>

      {/* TABS NAVIGATION (Visible que pour AdminRH) */}
      {isAdmin && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '2px solid var(--border)', paddingBottom: 0 }}>
          <button 
            style={{
              padding: '12px 24px', background: 'transparent', border: 'none',
              borderBottom: activeTab === 'simulation' ? '3px solid var(--primary)' : '3px solid transparent',
              color: activeTab === 'simulation' ? 'var(--primary)' : 'var(--text-3)',
              fontWeight: activeTab === 'simulation' ? 800 : 600,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s'
            }}
            onClick={() => setActiveTab('simulation')}
          >
            <Zap size={16} /> Aide au Matching
          </button>
          <button 
            style={{
              padding: '12px 24px', background: 'transparent', border: 'none',
              borderBottom: activeTab === 'validation' ? '3px solid var(--primary)' : '3px solid transparent',
              color: activeTab === 'validation' ? 'var(--primary)' : 'var(--text-3)',
              fontWeight: activeTab === 'validation' ? 800 : 600,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s'
            }}
            onClick={() => setActiveTab('validation')}
          >
            <ShieldCheck size={16} /> Validation DRH
          </button>
        </div>
      )}

      {/* --- ONGLET 1 : SIMULATION & MATCHING --- */}
      {activeTab === 'simulation' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 20, alignItems: 'start' }}>
          {/* LEFT PANEL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ overflow: 'visible' }}>
              <div className="card-header"><span className="card-title"><Search size={15} /> Agent à analyser</span></div>
              <div className="card-body">
                {!selectedAgent ? (
                  <div style={{ position: 'relative' }}>
                    <div className="search-box" style={{ width: '100%' }}>
                      <Search size={14} className="search-icon" />
                      <input className="search-input" placeholder="Rechercher un agent..." autoComplete="off" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={{ width: '100%' }} />
                    </div>
                    <AnimatePresence>
                      {searchTerm.length > 1 && (
                        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                          style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999, marginTop: 8, background: '#fff', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-xl)', maxHeight: 300, overflowY: 'auto' }}>
                          {searching ? <div style={{ padding: 20, textAlign: 'center' }}><div className="spinner" /></div> : (
                            <div style={{ padding: 4 }}>
                              {searchResults.slice(0, 6).map(agent => (
                                <div key={agent.matricule} className="search-result-item" onClick={() => handleSelectAgent(agent)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', cursor: 'pointer', borderRadius: 'var(--r-md)' }}>
                                  <div className="avatar avatar-sm" style={{ background: 'var(--primary)' }}>{agent.prenom?.[0]}{agent.nom?.[0]}</div>
                                  <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 700, fontSize: 13 }}>{agent.prenom} {agent.nom}</div>
                                    <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{agent.matricule}</div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px', borderRadius: 'var(--r-md)', background: 'var(--info-bg)', border: '1px solid var(--info-border)' }}>
                    <div className="avatar avatar-lg" style={{ background: 'var(--accent)' }}>{selectedAgent.prenom?.[0]}{selectedAgent.nom?.[0]}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{selectedAgent.prenom} {selectedAgent.nom}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 4 }}>{selectedAgent.matricule}</div>
                      <button 
                        onClick={() => navigate(`/agents/${selectedAgent.matricule}`)}
                        style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 11, fontWeight: 700, padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        <User size={12} /> Voir profil complet
                      </button>
                    </div>
                    <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedAgent(null); setMatchResults([]); }}><X size={14} /></button>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><span className="card-title"><Zap size={14} color="var(--warning)" /> Aide au Matching</span></div>
              <div className="card-body" style={{ fontSize: 13, color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 10 }}><div style={{ color: 'var(--accent)', fontWeight: 800 }}>1.</div> Sélectionnez un agent</div>
                <div style={{ display: 'flex', gap: 10 }}><div style={{ color: 'var(--accent)', fontWeight: 800 }}>2.</div> Analysez la compatibilité</div>
                <div style={{ display: 'flex', gap: 10 }}><div style={{ color: 'var(--accent)', fontWeight: 800 }}>3.</div> Explorez son profil complet</div>
              </div>
            </div>
          </div>

          {/* RESULTS PANEL */}
          <div>
            {!selectedAgent ? (
              <div className="card"><EmptyState icon={Users} title="Analyse de Mobilité" description="Veuillez sélectionner un agent pour commencer le matching avec les postes vacants." /></div>
            ) : loadingMatch ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{Array(3).fill(0).map((_, i) => <SkeletonCard key={i} />)}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700 }}>{matchResults.length} postes analysés</h2>
                  <button 
                    className="btn btn-outline btn-sm" 
                    onClick={handleDownloadMatchingPDF}
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <Download size={14} /> Exporter PDF
                  </button>
                </div>
                {matchResults.map((poste, i) => (
                  <motion.div key={poste.codeemplois || i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                    style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '16px 24px', background: '#fff', border: '1px solid var(--border)', borderRadius: 'var(--r-xl)', boxShadow: 'var(--shadow-sm)' }}>
                    <ScoreRing score={poste.score || 0} />
                    <div style={{ flex: 1 }}>
                      <h3 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 6px 0' }}>{poste.libellelongemplois || poste.codeemplois}</h3>
                      <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-3)' }}>
                        <span>Code: {poste.codeemplois}</span>
                        {(poste.ecarts || 0) > 0 ? (
                          <span style={{ color: 'var(--warning)', fontWeight: 700 }}>⚠ {poste.ecarts} écarts</span>
                        ) : (
                          <span style={{ color: 'var(--success)', fontWeight: 700 }}>✓ Profil complet</span>
                        )}
                      </div>
                    </div>
                    <button className="btn btn-primary" onClick={() => { setSelectedAnalysis(poste); setIsModalOpen(true); }}>Détails</button>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* --- ONGLET 2 : VALIDATION DRH (Visible que pour AdminRH) --- */}
      {isAdmin && activeTab === 'validation' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="card-title">Demandes en attente de décision</span>
            <select className="form-select" style={{ width: 180, height: 36, fontSize: 13 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">Tous les vœux</option>
              <option value="en_attente">⏳ En attente</option>
              <option value="valide">✅ Validés</option>
              <option value="refuse">❌ Refusés</option>
            </select>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: '0 0 var(--r-xl) var(--r-xl)' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Poste Cible</th>
                  <th>Date Demande</th>
                  <th>Priorité</th>
                  <th>Statut</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingVoeux ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}><div className="spinner" /> Chargement des demandes...</td></tr>
                ) : filteredVoeux.length > 0 ? filteredVoeux.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="avatar avatar-sm" style={{ background: 'var(--primary)', color: '#fff' }}>
                          {v.matricule.slice(-2)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600 }}>Agent {v.matricule}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Matricule: {v.matricule}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Briefcase size={14} color="var(--accent)" />
                        <div style={{ fontWeight: 500 }}>{v.code_poste}</div>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                        <Calendar size={14} color="var(--text-3)" />
                        {new Date(v.date_voeu).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${v.priorite >= 3 ? 'badge-danger' : v.priorite >= 2 ? 'badge-amber' : 'badge-primary'}`}>
                        {v.priorite >= 3 ? 'Urgent' : v.priorite >= 2 ? 'Moyen' : 'Normal'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {(!v.statut || v.statut === 'En attente') ? (
                          <span className="badge badge-amber" style={{ gap: 4 }}><Clock size={10} /> En attente</span>
                        ) : v.statut === 'Validé' ? (
                          <span className="badge badge-green" style={{ gap: 4 }}><CheckCircle size={10} /> Validé</span>
                        ) : (
                          <span className="badge badge-danger" style={{ gap: 4 }}><XCircle size={10} /> Refusé</span>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {(!v.statut || v.statut === 'En attente') ? (
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button 
                            className="btn btn-sm btn-success" 
                            style={{ gap: 4 }}
                            onClick={() => handleDecision(v.id, 'Validé')}
                          >
                            <CheckCircle size={14} /> Approuver
                          </button>
                          <button 
                            className="btn btn-sm btn-outline-danger" 
                            style={{ gap: 4 }}
                            onClick={() => handleDecision(v.id, 'Refusé')}
                          >
                            <XCircle size={14} /> Rejeter
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-3)', fontStyle: 'italic' }}>
                          Décision prise
                        </span>
                      )}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState icon={ArrowRightLeft} title="Aucune demande" description="Aucun vœu de mobilité ne correspond à ce filtre." />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* ANALYSIS MODAL (For Simulation) */}
      <AnimatePresence>
        {isModalOpen && selectedAnalysis && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div onClick={() => setIsModalOpen(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} 
              style={{ position: 'relative', width: '100%', maxWidth: 550, background: '#fff', borderRadius: 'var(--r-2xl)', overflow: 'hidden', boxShadow: 'var(--shadow-2xl)' }}>
              <div style={{ padding: '20px 24px', background: 'var(--primary)', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: 16, color: '#fff' }}>Détails : {selectedAnalysis.libellelongemplois}</h3>
                <button onClick={() => { setIsModalOpen(false); setShowProposeForm(false); }} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}><X size={20} /></button>
              </div>
              <div style={{ padding: 24 }}>
                {!showProposeForm ? (
                  <>
                    <div style={{ display: 'flex', gap: 20, marginBottom: 20, padding: 16, background: 'var(--gray-50)', borderRadius: 'var(--r-lg)', alignItems: 'center' }}>
                      <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--primary)' }}>{selectedAnalysis.score}%</div>
                      <div style={{ fontSize: 13, color: 'var(--text-2)' }}>Score de compatibilité calculé (Modèle GPEC).</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: 12, border: '1px solid var(--border)', borderRadius: 10 }}>
                        <span style={{ fontWeight: 600 }}>Savoir-faire (Cœur métier)</span>
                        <span style={{ fontWeight: 800, color: 'var(--primary)' }}>{Math.round(selectedAnalysis.score_sf)}%</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: 12, border: '1px solid var(--border)', borderRadius: 10 }}>
                        <span style={{ fontWeight: 600 }}>Critères RH (NOVA)</span>
                        <span style={{ 
                          fontWeight: 800, 
                          color: selectedAnalysis.is_eligible ? 'var(--success)' : 'var(--danger)',
                          padding: '2px 8px', borderRadius: 6,
                          background: selectedAnalysis.is_eligible ? '#ECFDF5' : '#FEF2F2'
                        }}>
                          {selectedAnalysis.is_eligible ? 'CONFORME' : 'NON CONFORME'}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 12 }}>
                      <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setIsModalOpen(false); setShowProposeForm(false); }}>Fermer</button>
                      <button className="btn btn-primary" style={{ flex: 2, gap: 8 }} onClick={() => setShowProposeForm(true)}>
                        <Send size={16} /> {isAdmin ? "Affecter directement" : "Proposer une mobilité"}
                      </button>
                    </div>
                  </>
                ) : (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                    <div style={{ marginBottom: 16 }}>
                      <label className="form-label">Niveau de priorité</label>
                      <select 
                        className="form-select" 
                        value={voeuForm.priorite}
                        onChange={(e) => setVoeuForm({ ...voeuForm, priorite: e.target.value })}
                      >
                        <option value={1}>Normal</option>
                        <option value={2}>Moyen</option>
                        <option value={3}>Urgent</option>
                      </select>
                      {!isAdmin && (
                        <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
                          Une mobilité urgente sera signalée en rouge à la DRH.
                        </p>
                      )}
                    </div>
                    <div style={{ marginBottom: 24 }}>
                      <label className="form-label">Commentaire (optionnel)</label>
                      <textarea 
                        className="form-input" 
                        rows={3}
                        placeholder={isAdmin ? "Justifiez cette affectation..." : "Justifiez brièvement cette demande..."}
                        value={voeuForm.commentaire}
                        onChange={(e) => setVoeuForm({ ...voeuForm, commentaire: e.target.value })}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 12 }}>
                      <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowProposeForm(false)}>Retour</button>
                      <button className={`btn ${isAdmin ? 'btn-primary' : 'btn-success'}`} style={{ flex: 2, gap: 8 }} onClick={handleSubmitVoeu}>
                        <CheckCircle size={16} /> {isAdmin ? "Valider l'affectation" : "Envoyer à la DRH"}
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Mobilite;

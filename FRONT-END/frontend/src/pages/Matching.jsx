import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Search, Users, UserX, Send, CheckCircle } from 'lucide-react';
import { usePostesVacants, useEmplois } from '../hooks/usePostes';
import api from '../api/api';
import { useToast } from '../components/ui/Toast/useToast';
import { SkeletonMatchingRow } from '../components/ui/Skeleton/Skeleton';
import EmptyState from '../components/ui/EmptyState/EmptyState';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download } from 'lucide-react';

const MatchingScore = ({ score }) => {
  const color = score >= 75 ? 'var(--success)' : score >= 50 ? 'var(--warning)' : 'var(--danger)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <svg width="52" height="52" viewBox="0 0 52 52">
        <circle cx="26" cy="26" r="22" fill="none" stroke="var(--border)" strokeWidth="4" />
        <circle cx="26" cy="26" r="22" fill="none" stroke={color} strokeWidth="4"
          strokeDasharray={`${(score / 100) * 138} 138`}
          strokeLinecap="round"
          transform="rotate(-90 26 26)"
          style={{ transition: 'stroke-dasharray 0.6s ease' }}
        />
        <text x="26" y="31" textAnchor="middle" fontSize="13" fontWeight="800" fill={color}>{score}%</text>
      </svg>
    </div>
  );
};

const MatchingPage = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedPoste, setSelectedPoste] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    if (state?.poste) {
      setSelectedPoste(state.poste);
      // On lance le matching automatiquement si besoin
      const autoMatch = async () => {
        setLoading(true);
        try {
          const res = await api.get(`/matching/${state.poste.codeemplois}`);
          setResults(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
          setError("Erreur lors du calcul du matching automatique.");
        } finally {
          setLoading(false);
        }
      };
      autoMatch();
    }
  }, [state]);

  // Pour la liste de recherche dynamique
  const { data: searchData, isLoading: searchingEmplois } = useEmplois(searchTerm);
  const emploisRecherche = searchData?.items || [];
  
  // Pour le menu déroulant classique complet (limité à 40 par défaut coté backend sans recherche)
  const { data: tousData, isLoading: lE } = useEmplois();
  const tousEmplois = tousData?.items || [];
  
  const { data: postes = [], isLoading: lP } = usePostesVacants();

  const handleSearch = async () => {
    if (!selectedPoste) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/matching/${selectedPoste.codeemplois}`);
      setResults(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      const msg = e.response?.data?.detail || "Une erreur est survenue lors du calcul du matching.";
      setResults([]);
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setPage(1);
    }
  };

  const handleSelectEmploi = (emploi) => {
    setSelectedPoste(emploi);
    setSearchTerm('');
    setResults([]); 
    setError(null); // Réinitialise l'erreur si on change d'emploi
  };

  const handleDownloadPDF = () => {
    if (!selectedPoste || results.length === 0) return;

    const doc = new jsPDF('l', 'mm', 'a4'); // 'l' pour landscape/paysage car beaucoup de colonnes
    
    // Titre
    doc.setFontSize(18);
    doc.setTextColor(41, 128, 185);
    doc.text(`Rapport de Matching : ${selectedPoste.libellecourtemplois || selectedPoste.libellelongemplois}`, 14, 20);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Code Poste: ${selectedPoste.codeemplois}`, 14, 28);
    doc.text(`Généré le: ${new Date().toLocaleString()}`, 14, 34);
    
    // Tableau
    const tableColumn = ["Agent / Matricule", "Poste Actuel", "Classement", "Score Métier", "SF", "SE", "S", "Alignement de Profil", "Status RH"];
    const tableRows = [];

    results.forEach(r => {
      const row = [
        `${r.nom || ''} ${r.prenom || ''}\n(${r.matricule})`,
        r.emploi_actuel || '—',
        r.classement || '—',
        `${Math.round(r.score_weighted || 0)}%`,
        `${Math.round(r.score_sf || 0)}%`,
        `${Math.round(r.score_se || 0)}%`,
        `${Math.round(r.score_s || 0)}%`,
        `${r.score_global || 0}%`,
        r.status === "eligible" ? "✓ CONFORME" : "✘ NON CONFORME"
      ];
      tableRows.push(row);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 40,
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 3, valign: 'middle' },
      columnStyles: {
        0: { cellWidth: 50 },
        7: { fontStyle: 'bold' }
      }
    });

    doc.save(`Matching_${selectedPoste.codeemplois}.pdf`);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ShieldCheck size={22} className="title-icon" /> Matching Intelligent</h1>
          <p className="page-subtitle">Sélectionnez un poste pour identifier les agents les plus éligibles</p>
        </div>
      </div>

      {/* Selector */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card" style={{ marginBottom: 20 }}>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 250px', gap: 24, alignItems: 'start' }}>
             
             {/* Section Recherche / Sélection */}
             <div>
                <div className="form-group" style={{ position: 'relative' }}>
                   <label className="form-label">Rechercher un Emploi Cible</label>
                   <div className="search-box" style={{ width: '100%' }}>
                      <Search size={16} className="search-icon" />
                      <input 
                        type="text" 
                        className="search-input" 
                        style={{ height: '44px', fontSize: '14px' }}
                        placeholder="Ex: GC31, Chef de division..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                      {searchTerm && (
                        <button style={{ position:'absolute', right:12, background:'none', border:'none', cursor:'pointer', color:'var(--text-3)' }} onClick={() => setSearchTerm('')}>
                          <ShieldCheck size={16} />
                        </button>
                      )}
                   </div>

                   {/* Dropdown de recherche */}
                   <div style={{ position: 'relative' }}>
                     {searchTerm.length > 1 && (
                       <motion.div 
                         initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                         style={{ 
                           position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100, marginTop: 8,
                           background: 'var(--surface)', border: '1px solid var(--border)',
                           borderRadius: 'var(--r-md)', overflow: 'hidden', boxShadow: 'var(--shadow-xl)',
                           maxHeight: 250, overflowY: 'auto'
                         }}
                       >
                         {searchingEmplois ? (
                           <div className="loading-overlay" style={{ minHeight: 80 }}><div className="spinner" /></div>
                         ) : emploisRecherche.length > 0 ? (
                           emploisRecherche.map(emploi => (
                             <div 
                               key={emploi.codeemplois} 
                               onClick={() => handleSelectEmploi(emploi)} 
                               style={{ 
                                 padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid var(--border)',
                                 transition: 'background 0.2s', display: 'flex', alignItems: 'center', gap: 10
                               }}
                               onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--gray-50)'}
                               onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                             >
                               <div className="avatar avatar-sm" style={{ background: 'var(--accent)', color: '#fff' }}>E</div>
                               <div>
                                 <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-1)' }}>{emploi.libellecourtemplois || emploi.libellelongemplois}</div>
                                 <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Code: {emploi.codeemplois}</div>
                               </div>
                             </div>
                           ))
                         ) : (
                           <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>Aucun poste trouvé.</div>
                         )}
                       </motion.div>
                     )}
                   </div>
                </div>

                <div className="divider" style={{ margin: '16px 0' }} />

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Ou choisir parmi la liste par défaut</label>
                  <select className="form-select"
                    style={{ height: '44px' }}
                    value={selectedPoste ? selectedPoste.codeemplois : ""}
                    onChange={e => {
                      const found = tousEmplois.find(emp => emp.codeemplois === e.target.value);
                      if (found) handleSelectEmploi(found);
                    }}>
                    <option value="" disabled>— Sélectionner un emploi —</option>
                    {tousEmplois.map(e => (
                      <option key={e.codeemplois} value={e.codeemplois}>
                        [{e.codeemplois}] {e.libellecourtemplois || e.libellelongemplois}
                      </option>
                    ))}
                  </select>
                </div>
             </div>

             {/* Emploi sélectionné et bouton action */}
             <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
               {selectedPoste ? (
                 <div style={{ padding: 16, background: 'var(--info-bg)', border: '1px solid var(--info-border)', borderRadius: 'var(--r-md)' }}>
                   <div style={{ fontSize: 11, color: 'var(--info)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Poste Sélectionné</div>
                   <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-1)' }}>{selectedPoste.libellecourtemplois || selectedPoste.libellelongemplois}</div>
                   <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>{selectedPoste.codeemplois}</div>
                 </div>
               ) : (
                 <div style={{ padding: 16, background: 'var(--gray-50)', border: '1px dashed var(--border)', borderRadius: 'var(--r-md)', textAlign: 'center' }}>
                   <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Aucun poste sélectionné</div>
                 </div>
               )}

               <button className="btn btn-primary" style={{ height: 44 }} onClick={handleSearch} disabled={!selectedPoste || loading}>
                 {loading ? <><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Analyse en cours…</> : <><Search size={15} /> Lancer le matching</>}
               </button>
             </div>

          </div>
        </div>
      </motion.div>
      
      {/* Alert Error */}
      {error && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card" style={{ borderColor: 'var(--danger)', background: '#FEF2F2', marginBottom: 20 }}>
          <div className="card-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, color: 'var(--danger)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <ShieldCheck size={20} />
              <div style={{ fontWeight: 600, fontSize: 13 }}>{error}</div>
            </div>
            
            {error.includes("conditions d'accès") && (
              <button className="btn btn-sm btn-danger" onClick={() => navigate('/conditions-poste')}>
                Configurer les conditions
              </button>
            )}
            {error.includes("compétences requises") && (
              <button className="btn btn-sm btn-danger" onClick={() => navigate(`/postes/${selectedPoste?.codeemplois}`)}>
                Définir les compétences
              </button>
            )}
          </div>
        </motion.div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="card-title" style={{ marginBottom: 0 }}><Users size={17} /> Agents Éligibles — {results.length} résultats</span>
              <span className="badge badge-green">Matching réalisé</span>
            </div>
            <button 
              className="btn btn-outline btn-sm" 
              onClick={handleDownloadPDF}
              style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32 }}
            >
              <Download size={14} /> Exporter PDF
            </button>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Matricule</th>
                  <th>Poste Actuel</th>
                  <th>Classement</th>
                  <th style={{ textAlign: 'center' }}>Score Métier</th>
                  <th style={{ textAlign: 'center' }}>Alignement de Profil</th>
                  <th>Status RH</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => {
                  return (
                    <tr key={i}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="avatar" style={{ width: 32, height: 32, fontSize: 12,
                            background: `hsl(${(parseInt(r.matricule) || i * 37) % 360}, 70%, 40%)` }}>
                            {(r.matricule || '?').slice(0, 2)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{r.nom || r.prenom || r.matricule}</div>
                            {r.emploi_actuel && <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.emploi_actuel}</div>}
                          </div>
                        </div>
                      </td>
                      <td><span className="badge badge-slate" style={{ fontFamily: 'monospace' }}>{r.matricule}</span></td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-2)', fontWeight: 500 }}>{r.emploi_actuel || '—'}</td>
                      <td><span className="badge badge-primary">{r.classement || '—'}</span></td>
                      <td style={{ textAlign: 'center' }}>
                        <MatchingScore score={Math.round(r.score_weighted || 0)} />
                        <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 2, fontWeight: 600 }}>
                          Savoir-faire: {Math.round(r.score_sf || 0)}%
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-2)' }}>{r.score_global || 0}%</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {r.status === "eligible" ? (
                            <span className="badge badge-green" style={{ border: '1px solid var(--success-border)' }}>✓ CONFORME</span>
                          ) : (
                            <span className="badge badge-danger">✘ NON CONFORME</span>
                          )}
                          {r.motifs_rejet?.map((m, mi) => (
                            <span key={mi} className="badge badge-amber" title={m}>⚠ {m.slice(0, 15)}…</span>
                          ))}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button 
                            className="btn btn-sm btn-primary"
                            style={{ gap: 6 }}
                            onClick={() => navigate(`/agents/${r.matricule}`)}
                          >
                            <Users size={14} /> Afficher profil agent
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Results — Skeleton while loading */}
      {loading && (
        <div className="card">
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {Array(5).fill(0).map((_, i) => <SkeletonMatchingRow key={i} />)}
          </div>
        </div>
      )}

      {!loading && results.length === 0 && selectedPoste && !error && (
        <EmptyState
          icon={UserX}
          title="Aucun candidat trouvé"
          description="Aucun profil ne remplit les critères administratifs."
        />
      )}
    </div>
  );
};

export default MatchingPage;

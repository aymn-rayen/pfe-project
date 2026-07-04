import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Briefcase, FileText, Award, Save, GraduationCap, X, Users, Trash2, Download } from 'lucide-react';
import { useEmplois, useConditionsPoste, useJobRequirements, useSaveBulkJobRequirements, usePostesVacants, usePublishPosteVacant } from '../hooks/usePostes';
import { useCompetences, useCompetencesCategories } from '../hooks/useCompetences';
import { useAuth } from '../context/AuthContext';
import api from '../api/api';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const TABS = [
  { id: 'profil', label: 'Détails & Conditions', icon: FileText },
  { id: 'competences', label: 'Compétences Requises', icon: Award },
  { id: 'historique', label: 'Historique Mobilité', icon: Users },
];

const LEVEL_LABELS = ['', 'Absente / Non Requise', 'Base / À développer', 'Maîtrise / À parfaire', 'Expert / Acquise'];

const PosteDetail = () => {
  const { codeemplois } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const [activeTab, setActiveTab] = useState('profil');
  const [localSkills, setLocalSkills] = useState({});
  const [historique, setHistorique] = useState([]);
  const [loadingHist, setLoadingHist] = useState(false);

  // -- Queries --
  const { data: emploisData, isLoading: loadingEmplois } = useEmplois(codeemplois);
  const emplois = emploisData?.items || [];
  const poste = emplois.find(e => e.codeemplois === codeemplois);

  const { data: vacants = [] } = usePostesVacants();
  const isPublished = vacants.some(v => v.codeemplois === codeemplois);
  const publishMutation = usePublishPosteVacant();

  // Fetch all conditions and find the targeted one
  const { data: conditionsData, isLoading: loadingCond } = useConditionsPoste(0, 1000); // We might need to fetch a lot if we search by code on client
  const conditions = conditionsData?.items || [];
  const condition = conditions.find(c => c.code_poste === codeemplois);

  // Fetch referential for competencies
  const { data: categories = [], isLoading: loadingCat } = useCompetencesCategories();
  const { data: allCompetences = [], isLoading: loadingComp } = useCompetences();

  // Fetch actual requirements
  const { data: requirements = [], isLoading: loadingReq } = useJobRequirements(codeemplois);
  const saveRequirements = useSaveBulkJobRequirements();

  // Initialize local skills state
  useEffect(() => {
    if (requirements.length > 0) {
      const init = {};
      requirements.forEach(r => {
        init[r.competence_id] = r.niveau_requis;
      });
      setLocalSkills(init);
    } else {
      setLocalSkills({});
    }
  }, [requirements, activeTab]);

  useEffect(() => {
    if (activeTab === 'historique') {
      const fetchHist = async () => {
        setLoadingHist(true);
        try {
          const res = await api.get('/mobilites/historique');
          // Filter by this job's title or code
          const filtered = res.data.filter(h =>
            h.nouveau_poste === poste?.libellelongemplois ||
            h.nouveau_poste === poste?.codeemplois
          );
          setHistorique(filtered);
        } catch (e) {
          console.error("Erreur historique", e);
        } finally {
          setLoadingHist(false);
        }
      };
      if (poste) fetchHist();
    }
  }, [activeTab, poste]);

  const handleDeleteHist = async (id) => {
    if (!window.confirm("Voulez-vous vraiment supprimer cet enregistrement de l'historique ?")) return;
    try {
      await api.delete(`/mobilites/historique/${id}`);
      setHistorique(historique.filter(h => h.id !== id));
      alert("Historique supprimé.");
    } catch (e) {
      alert("Erreur lors de la suppression.");
    }
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();

    // Titre
    doc.setFontSize(16);
    doc.text(`Historique des Mobilites - ${poste?.codeemplois}`, 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(poste?.libellelongemplois || "Poste", 14, 30);

    // Tableau
    const tableColumn = ["Agent", "Poste d'Origine", "Classement", "Date de Mutation"];
    const tableRows = [];

    historique.forEach(h => {
      const row = [
        `${h.agent_nom} (${h.matricule})`,
        h.ancien_poste || '-',
        h.classement || '-',
        new Date(h.date_validation).toLocaleDateString()
      ];
      tableRows.push(row);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 40,
      theme: 'grid',
      styles: { fontSize: 10 },
      headStyles: { fillColor: [41, 128, 185] }
    });

    doc.save(`Historique_Mobilite_${poste?.codeemplois}.pdf`);
  };

  if (loadingEmplois) return (
    <div className="loading-overlay" style={{ minHeight: '60vh' }}>
      <div className="spinner" />
      <span>Chargement du poste…</span>
    </div>
  );

  if (!poste) return (
    <div className="empty-state" style={{ minHeight: '60vh' }}>
      <div className="empty-state-title">Poste introuvable</div>
      <div className="empty-state-desc">Code : {codeemplois}</div>
      <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => navigate(-1)}>
        Retour
      </button>
    </div>
  );

  const handleLevelChange = (compId, level) => {
    setLocalSkills(prev => {
      const next = { ...prev };
      if (level <= 1) {
        delete next[compId]; // Will be treated as not required
      } else {
        next[compId] = level;
      }
      return next;
    });
  };

  const handleSaveCompetences = async () => {
    // Transform dict to array
    const skillsToSave = Object.entries(localSkills).map(([compId, niveau]) => ({
      competence_id: parseInt(compId, 10),
      niveau: niveau
    }));

    // The backend will ignore or delete skills with niveau <= 1 as implemented recently
    try {
      await saveRequirements.mutateAsync({ codeemplois, skills: skillsToSave });
      alert('Exigences enregistrées avec succès.');
    } catch (e) {
      alert('Erreur lors de la sauvegarde : ' + (e.response?.data?.detail || e.message));
    }
  };

  return (
    <div>
      {/* Back and Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Précédent
        </button>
        <div style={{ display: 'flex', gap: '8px' }}>
          {isPublished ? (
            can('matching', 'read') && (
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/matching', { state: { poste: poste } })}>
                <Users size={15} /> Lancer le Matching
              </button>
            )
          ) : (
            can('postes', 'write') && (
              <button
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  const ok = window.confirm(`Voulez-vous publier ce poste sur la bourse interne ?`);
                  if (!ok) return;
                  try {
                    await publishMutation.mutateAsync({
                      codeemplois: poste.codeemplois,
                      date_publication: new Date().toISOString().split('T')[0],
                      est_actif: true,
                      statut: 'OUVERT'
                    });
                    alert('Poste publié avec succès !');
                  } catch (e) {
                    alert('Erreur lors de la publication');
                  }
                }}
                disabled={publishMutation.isPending}
              >
                <Briefcase size={15} /> {publishMutation.isPending ? 'Publication...' : 'Publier sur la Bourse'}
              </button>
            )
          )}
        </div>
      </div>

      {/* Poste Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card" style={{ marginBottom: 20, borderTop: '4px solid var(--accent)' }}>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' }}>
            <div className="avatar avatar-xl" style={{
              background: 'var(--info-bg)', color: 'var(--accent)',
              fontSize: 28, width: 70, height: 70, border: '1px solid var(--info-border)'
            }}>
              <Briefcase size={32} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700 }}>{poste.libellelongemplois || poste.libellecourtemplois || 'Poste sans nom'}</h2>
                {poste.chef_dep_div && <span className="badge badge-purple">Chef Dep / Div</span>}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
                <span style={{ fontFamily: 'monospace', background: 'var(--bg)', padding: '2px 8px', borderRadius: 4, border: '1px solid var(--border)' }}>
                  Code : {poste.codeemplois}
                </span>
                {poste.etatactif !== undefined && !poste.etatactif && (
                  <span className="badge badge-slate">Inactif</span>
                )}
              </div>
            </div>

            {/* Quick stats */}
            <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
              <div style={{ textAlign: 'center', padding: '10px 20px', background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent)' }}>{Object.keys(localSkills).length || requirements.length}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Compétences Require</div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="card">
        <div className="tabs" style={{ padding: '0 20px' }}>
          {TABS.map(t => {
            const Icon = t.icon;
            return (
              <button key={t.id} className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}>
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="card-body">

          {/* --- TAB: PROFIL & CONDITIONS --- */}
          {activeTab === 'profil' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-1)' }}>Dossier des Conditions d'Accès</h3>
                {can('conditions', 'write') && (
                  <button className="btn btn-outline btn-sm" onClick={() => navigate('/conditions-poste')}>
                    Gérer les conditions
                  </button>
                )}
              </div>

              {loadingCond ? (
                <div className="loading-overlay" style={{ minHeight: 150 }}><div className="spinner" /></div>
              ) : !condition ? (
                <div className="empty-state">
                  <FileText size={36} className="empty-state-icon" />
                  <div className="empty-state-title">Aucune condition définie</div>
                  <div className="empty-state-desc">Ce poste n'a pas encore de conditions d'éligibilité configurées.</div>
                  {can('conditions', 'write') && (
                    <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={() => navigate('/conditions-poste')}>
                      Configurer maintenant
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid-2" style={{ gap: 24 }}>
                  <div>
                    <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', marginBottom: 12 }}>Critères d'expérience & Âge</h4>
                    <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-2)', fontSize: 13 }}>Ancienneté Min.</span>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{condition.anciennete ? `${condition.anciennete} Ans` : '—'}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-2)', fontSize: 13 }}>Stat. sur le Poste Min.</span>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{condition.temp_ST_Poste ? `${condition.temp_ST_Poste} Mois/Ans` : '—'}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-2)', fontSize: 13 }}>Âge Max.</span>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{condition.age_max ? `${condition.age_max} Ans` : '—'}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-2)', fontSize: 13 }}>Exercice / Resp.</span>
                        <span style={{ fontWeight: 600, fontSize: 13, textAlign: 'right', maxWidth: 180 }}>{condition.Exercice_responsabilite || '—'}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', marginBottom: 12 }}>Critères Administratifs & Formation</h4>
                    <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <span style={{ color: 'var(--text-2)', fontSize: 13 }}>Classements admis</span>
                        <span style={{ fontWeight: 600, fontSize: 13, textAlign: 'right' }}>
                          {Array.isArray(condition.classements) && condition.classements.length > 0 ? (
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              {condition.classements.map((c, idx) => (
                                <span key={idx} className="badge badge-slate">
                                  {typeof c === 'string' ? c : (c.classement || JSON.stringify(c))}
                                </span>
                              ))}
                            </div>
                          ) : 'Tous'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-2)', fontSize: 13 }}>Écart Class. Max.</span>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{condition.ecartClassement ? `± ${condition.ecartClassement}` : '—'}</span>
                      </div>

                      <div style={{ borderTop: '1px solid var(--border-sm)', paddingTop: 10, marginTop: 4 }}>
                        <span style={{ color: 'var(--text-2)', fontSize: 13, display: 'block', marginBottom: 6 }}>Diplômes Obligatoires</span>
                        {Array.isArray(condition.diplomes) && condition.diplomes.length > 0 ? (
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {condition.diplomes.map((d, idx) => (
                              <span key={idx} className="badge badge-primary">
                                <GraduationCap size={12} style={{ marginRight: 4 }} />
                                {typeof d === 'string' ? d : (d.libelle || JSON.stringify(d))}
                              </span>
                            ))}
                          </div>
                        ) : <span style={{ fontSize: 13, fontWeight: 600 }}>—</span>}
                      </div>
                    </div>
                  </div>

                  {condition.sanctions?.length > 0 && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--danger)', textTransform: 'uppercase', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <AlertTriangle size={14} /> Filtres Eliminatoires (Sanctions actives)
                      </h4>
                      <div style={{ background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', borderRadius: 8, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {Array.isArray(condition.sanctions) && condition.sanctions.map((s, i) => (
                          <div key={i} style={{ display: 'flex', gap: 12, fontSize: 13 }}>
                            <span style={{ fontWeight: 600 }}>[Event: {s?.event_id || '?'}]</span>
                            <span>Sanction valide pour une durée de <strong>{s?.duree || 'N/A'}</strong></span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </div>
          )}

          {/* --- TAB: COMPETENCES REQUISES --- */}
          {activeTab === 'competences' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-1)' }}>Cible d'Exigences (Compétences)</h3>
                  <p style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 4 }}>
                    Définissez le niveau minimal exigé pour ce poste. Toute note <strong>1 (Absente)</strong> ou non sélectionnée ne sera pas enregistrée.
                  </p>
                </div>
                {can('postes', 'write') && (
                  <button
                    className="btn btn-primary"
                    onClick={handleSaveCompetences}
                    disabled={saveRequirements.isPending || loadingCat || loadingComp}
                  >
                    {saveRequirements.isPending ? 'Sauvegarde...' : <><Save size={16} /> Enregistrer les objectifs</>}
                  </button>
                )}
              </div>

              {loadingCat || loadingComp || loadingReq ? (
                <div className="loading-overlay" style={{ minHeight: 200 }}><div className="spinner" /></div>
              ) : categories.length === 0 ? (
                <div className="empty-state">
                  <Award size={36} className="empty-state-icon" />
                  <div className="empty-state-title">Référentiel des compétences vide</div>
                  <div className="empty-state-desc">Remplissez le référentiel avant de cibler ce poste.</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
                  {categories.map(cat => {
                    const catComps = allCompetences.filter(c => c.categorie_id === cat.id);
                    if (catComps.length === 0) return null;

                    return (
                      <div key={cat.id}>
                        <h4 style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)', borderBottom: '2px solid var(--info-border)', paddingBottom: 8, marginBottom: 16 }}>
                          {cat.libelle}
                        </h4>
                        <div className="table-container" style={{ borderRadius: 8, border: '1px solid var(--border)' }}>
                          <table className="table">
                            <thead style={{ background: 'var(--bg)' }}>
                              <tr>
                                <th style={{ width: '10%' }}>Code</th>
                                <th style={{ width: '40%' }}>Intitulé de la compétence</th>
                                <th style={{ width: '50%', textAlign: 'center' }}>Niveau Exigé (Minimum)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {catComps.map((comp, i) => {
                                // Current local value
                                const val = localSkills[comp.id] || 0; // 0 = Note empty, implicitly 1 (Not selected)

                                return (
                                  <tr key={comp.id} style={{ borderBottom: i === catComps.length - 1 ? 'none' : '' }}>
                                    <td><span className="badge badge-slate" style={{ fontFamily: 'monospace' }}>{comp.code}</span></td>
                                    <td style={{ fontWeight: 500, fontSize: 13.5 }}>{comp.libelle}</td>
                                    <td style={{ padding: '8px 16px' }}>
                                      <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                                        <button
                                          className="btn btn-sm"
                                          onClick={() => handleLevelChange(comp.id, 1)}
                                          disabled={!can('postes', 'write')}
                                          style={{
                                            flex: 1,
                                            background: val <= 1 ? 'var(--info-bg)' : 'transparent',
                                            color: val <= 1 ? 'var(--accent)' : 'var(--text-3)',
                                            border: val <= 1 ? '1px solid var(--accent)' : '1px solid var(--border)',
                                            fontWeight: val <= 1 ? 600 : 400,
                                            cursor: can('postes', 'write') ? 'pointer' : 'not-allowed'
                                          }}
                                          title="Non Exigée (Absente ou niveau 1)"
                                        >
                                          Non Req.
                                        </button>

                                        {[2, 3, 4].map(n => {
                                          const isActive = val === n;
                                          const bgColors = ['', '', 'var(--warning)', 'var(--info)', 'var(--success)'];
                                          const textColors = ['', '', '#9a3412', '#075985', '#166534'];
                                          const borderColors = ['', '', '#fdba74', '#7dd3fc', '#86efac'];

                                          return (
                                            <button
                                              key={n}
                                              className="btn btn-sm"
                                              onClick={() => handleLevelChange(comp.id, n)}
                                              disabled={!can('postes', 'write')}
                                              style={{
                                                flex: 1,
                                                background: isActive ? bgColors[n] : 'transparent',
                                                color: isActive ? textColors[n] : 'var(--text-2)',
                                                border: isActive ? `1px solid ${borderColors[n]}` : '1px solid var(--border)',
                                                fontWeight: isActive ? 700 : 500,
                                                cursor: can('postes', 'write') ? 'pointer' : 'not-allowed'
                                              }}
                                              title={LEVEL_LABELS[n]}
                                            >
                                              Niv {n}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* --- TAB: HISTORIQUE MOBILITÉ --- */}
          {activeTab === 'historique' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-1)' }}>Historique des Mobilités</h3>
                  <p style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 4 }}>
                    Agents ayant rejoint ce poste via la Bourse de Mobilité Interne.
                  </p>
                </div>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={handleDownloadPDF}
                  disabled={historique.length === 0}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Download size={14} /> Exporter PDF
                </button>
              </div>

              <div className="table-container" style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-xl)' }}>
                <table className="table">
                  <thead style={{ background: 'var(--bg)' }}>
                    <tr>
                      <th>Agent</th>
                      <th>Poste d'Origine</th>
                      <th>Classement</th>
                      <th>Date de Mutation</th>
                      {can('postes', 'write') && <th style={{ textAlign: 'right' }}>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {loadingHist ? (
                      <tr><td colSpan={can('postes', 'write') ? 5 : 4} style={{ textAlign: 'center', padding: 40 }}><div className="spinner" /> Chargement...</td></tr>
                    ) : historique.length > 0 ? historique.map((h) => (
                      <tr key={h.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{h.agent_nom}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{h.matricule}</div>
                        </td>
                        <td style={{ color: 'var(--text-2)' }}>{h.ancien_poste}</td>
                        <td><span className="badge badge-outline">{h.classement || '-'}</span></td>
                        <td>{new Date(h.date_validation).toLocaleDateString()}</td>
                        {can('postes', 'write') && (
                          <td style={{ textAlign: 'right' }}>
                            <button
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--danger)', padding: 6 }}
                              onClick={() => handleDeleteHist(h.id)}
                              title="Supprimer de l'historique"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        )}
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={can('postes', 'write') ? 5 : 4} style={{ textAlign: 'center', padding: 40, color: 'var(--text-3)' }}>
                          Aucune mobilité n'a encore été effectuée vers ce poste.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default PosteDetail;

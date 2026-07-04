import React, { useState, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, User, GraduationCap, ClipboardList, Award, Languages, 
  TrendingUp, Calendar, Briefcase, MapPin, CheckCircle2, ShieldCheck,
  BookOpen, AlertCircle, Search, PlusCircle, Sparkles
} from 'lucide-react';
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { useAgent, useAgentFormations } from '../hooks/useAgents';
import { useEvaluationsByAgent, useCalculateGaps } from '../hooks/useEvaluations';
import { useRecommendations, useCreatePlan, usePlansByAgent, useAdHocRecommendation } from '../hooks/usePlans';
import { usePredictAgent, useModelInfo } from '../hooks/usePrediction';
import { Zap, Lightbulb, Brain, Activity, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast/useToast';

const TABS = [
  { id: 'profil', label: 'Profil', icon: User },
  { id: 'formations', label: 'Formations', icon: GraduationCap },
  { id: 'evaluations', label: 'Évaluations', icon: ClipboardList },
  { id: 'competences', label: 'Compétences', icon: Award },
  { id: 'recommendations', label: 'Recommandations', icon: Lightbulb },
  { id: 'ia', label: 'Analyse IA', icon: Brain },
];

const getInitials = (nom = '', prenom = '') => `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase() || '??';

// Mapping d'affichage : remplace les noms internes des thèmes par des libellés lisibles
const THEME_LABELS = {
  // ── Étude et Développement ──
  'scrum master psm i':                               'Méthodologies Agile',
  'génie logiciel':                                   'Bonnes Pratiques de Développement',
  'clean code':                                       'Qualité du Code',
  'python':                                           'Développement Logiciel',
  'java avancé':                                      'Développement Logiciel',
  'développement web full-stack':                     'Développement Logiciel',
  'architecture logicielle':                          'Architecture Applicative',
  'uml 2':                                            'Modélisation & Architecture',
  'uml avancé':                                       'Modélisation & Architecture',
  'merise':                                           'Modélisation & Architecture',
  'bpmn 2.0':                                         'Modélisation des Processus',
  'togaf 10 foundation':                              'Architecture d\'Entreprise',
  'togaf 10 foundation & practitioner':               'Architecture d\'Entreprise',

  // ── Tests et Qualité ──
  'istqb ctfl foundation':                            'Assurance Qualité Logicielle',
  'istqb ctal test manager':                          'Stratégies de Test',
  'gestion de la recette fonctionnelle':              'Gestion des Recettes',

  // ── Mise en Production / DevOps ──
  'devops foundation':                                'DevOps et Automatisation',
  'ci/cd avec jenkins et gitlab':                     'Intégration et Déploiement Continu',
  'release management':                               'Gestion des Releases',

  // ── SI, Normes & Gouvernance ──
  'itil 4':                                           'Gestion des Services IT',
  'itil 4 foundation':                                'Gestion des Services IT',
  'cmmi v2.0 associate':                              'Maturité et Qualité des Processus',
  'iso/iec 20000-1 foundation':                       'Standards de Services IT',
  'iso 9001':                                         'Management de la Qualité',
  'lean management':                                  'Optimisation des Processus',
  'gestion documentaire':                             'Gestion Documentaire',

  // ── Sécurité ──
  'iso 27001 foundation':                             'Sécurité des Systèmes d\'Information',
  'iso 27001 lead auditor':                           'Audit de Sécurité',
  'sensibilisation à la cybersécurité et aux cybermenaces (anssi)': 'Sensibilisation Cybersécurité',
  'rgpd et protection des données personnelles':      'Protection des Données',
  'cisa':                                             'Audit en Sécurité Informatique',
  'ceh':                                              'Ethical Hacking',

  // ── Infrastructure & Cloud ──
  'comptia network+':                                 'Réseaux et Infrastructure',
  'cloud computing foundation':                       'Cloud Computing',
  'cdcp':                                             'Data Center',
  'virtualisation et stockage en data center (vmware/san/nas)': 'Virtualisation & Stockage',
  'continuité d\'activité et résilience des data centers (pra/pca)': 'Continuité d\'Activité',
  'rhcsa':                                            'Administration Linux',
  'administration windows server':                    'Administration Windows',
  'powershell & bash':                                'Automatisation Système',
  'stockage san/nas':                                 'Stockage Réseau',
  'sauvegarde et restauration':                       'Sauvegarde & Restauration',
  'records management':                               'Archivage & Records Management',
  'vcp-dcv vmware vsphere':                           'Virtualisation VMware',
  'cka':                                              'Kubernetes & Conteneurs',
  'microsoft azure / hyper-v':                        'Cloud Microsoft Azure',
  'supervision et monitoring':                        'Supervision & Monitoring',
  'gestion du pca/pra':                               'Gestion de la Continuité',
  'tma':                                              'Maintenance Applicative',
  'gestion de la dette technique':                    'Gestion de la Dette Technique',
  'power platform':                                   'Outils Low-Code Microsoft',
  'intelligence artificielle appliquée aux si':       'Data & Intelligence Artificielle',
  'outils collaboratifs microsoft 365':               'Outils Collaboratifs',

  // ── Gestion de Projet ──
  'pmp':                                              'Gestion de Projet (PMP)',
  'prince2 7 foundation':                             'Gestion de Projet PRINCE2',
  'management de projet hybride':                     'Gestion de Projet Hybride',

  // ── Management & SI ──
  'management d\'équipe':                             'Management Opérationnel',
  'gestion du temps et des priorités':                'Organisation & Priorités',
  'pilotage opérationnel':                            'Pilotage Opérationnel',
  'management par objectifs (okr)':                   'Management par Objectifs',

  // ── Besoins & Marchés ──
  'ireb cpre foundation':                             'Ingénierie des Besoins',
  'ireb cpre':                                        'Ingénierie des Besoins',
  'techniques d\'entretien et d\'atelier pour l\'expression des besoins': 'Expression des Besoins',
  'rédaction de cahier des charges fonctionnel (expression du besoin moa)': 'Cahier des Charges Fonctionnel',
  'rédaction du cctp':                                'Cahier des Charges Techniques',
  'appels d\'offres it':                              'Gestion des Appels d\'Offres',
  'droit des marchés publics':                        'Réglementation Marchés Publics',
  'rédaction et analyse des pièces contractuelles d\'un marché public': 'Contrats Marchés Publics',
  'contrôle et audit des marchés publics':            'Audit Marchés Publics',
  'marchés publics it':                               'Marchés Publics IT',

  // ── Finance & Gestion ──
  'finances pour non-financiers':                     'Notions Financières',
  'élaboration et suivi budgétaire d\'un projet si':  'Gestion Budgétaire Projet',
  'contrôle de gestion':                              'Contrôle de Gestion',
  'rédaction et négociation des contrats it et infogérance': 'Gestion des Contrats IT',
  'pilotage et évaluation des prestataires si':       'Pilotage des Prestataires',

  // ── RH ──
  'gpec':                                             'Gestion Prévisionnelle des Emplois',
  'recrutement et intégration':                       'Recrutement',
  'gestion des carrières et entretiens professionnels': 'Gestion des Carrières',

  // ── Veille ──
  'veille stratégique et technologique':              'Veille Technologique',
  'knowledge management':                             'Gestion des Connaissances',
  'intelligence économique':                          'Intelligence Économique',

  // ── Langues ──
  'technical english for it professionals':           'Anglais Technique IT',
  'toeic':                                            'Formation en Langues Étrangères',
  'english for engineering':                          'Anglais Professionnel',

  // ── Habiletés personnelles & comportementales ──
  'process communication model (pcm)':                'Communication Professionnelle',
  'gestion du stress et résilience':                  'Gestion du Stress',
  'affirmation de soi':                               'Développement Personnel',
  'communication non violente (cnv)':                 'Communication Bienveillante',
  'écoute active et empathie':                        'Intelligence Relationnelle',
  'gestion des conflits':                             'Gestion des Conflits',
  'organisation personnelle':                         'Organisation Personnelle',
  'gestion des priorités':                            'Gestion des Priorités',
  'lean personnel':                                   'Efficacité Personnelle',
  'pensée critique':                                  'Esprit Critique',
  'design thinking':                                  'Design Thinking',
  'analyse systémique':                               'Analyse Systémique',
  'leadership situationnel':                          'Leadership',
  'coaching professionnel':                           'Coaching & Accompagnement',
  'prise de parole en public':                        'Prise de Parole en Public',
  'communication écrite':                             'Communication Écrite',
  'négociation et influence':                         'Négociation',
  'développer son autonomie':                         'Autonomie Professionnelle',
  'éthique professionnelle':                          'Éthique & Déontologie',
  'prosci adkar':                                     'Gestion du Changement',
  'agilité personnelle et organisationnelle':         'Agilité & Adaptabilité',
  'gestion de la transition professionnelle':         'Transition Professionnelle',
  'gestion de l\'urgence':                            'Gestion des Situations Critiques',
  'organisation et flexibilité':                      'Flexibilité & Organisation',
  'astreinte et gestion des situations critiques':    'Gestion des Astreintes',
  'introduction aux si':                              'Fondamentaux des SI',
  'cartographie et gouvernance des si (cobit 2019 foundation)': 'Gouvernance des SI',
};
const getThemeLabel = (theme) => THEME_LABELS[theme?.toLowerCase()] ?? theme;

const AgentDetail = () => {
  const { matricule } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, ROLES } = useAuth();
  const [activeTab, setActiveTab] = useState(location.state?.activeTab || 'profil');

  const { data: agent, isLoading: loadingAgent, error } = useAgent(matricule);
  const { data: formations = [], isLoading: loadingFormations } = useAgentFormations(matricule);
  const { data: evaluations = [], isLoading: loadingEvals } = useEvaluationsByAgent(matricule);
  const { data: recommendations = [], isLoading: loadingRecs } = useRecommendations(matricule);
  const { data: aiPrediction, isLoading: loadingAi } = usePredictAgent(matricule);
  const { data: modelInfo } = useModelInfo();
  const { mutate: calcGaps, isPending: isCalcLoading } = useCalculateGaps();
  
  const { data: agentPlans = [], refetch: refetchPlans } = usePlansByAgent(matricule);
  const createPlan = useCreatePlan();
  const { toast } = useToast();
  
  const [manualQuery, setManualQuery] = useState('');
  const [manualResults, setManualResults] = useState(null);
  const adHocRec = useAdHocRecommendation();

  const handleManualRecommend = async () => {
    if (!manualQuery.trim()) return;
    try {
      const results = await adHocRec.mutateAsync(manualQuery);
      setManualResults(results);
    } catch (err) {
      toast.error("Erreur lors de la recommandation manuelle.");
    }
  };
  
  const handleSelectRecommendation = async (rec, theme) => {
    try {
      await createPlan.mutateAsync({
        matricule: agent.matricule,
        formation: theme,
        date_prevue: new Date().toISOString().split('T')[0],
        responsable: 'Admin',
        statut: 'validé',
        valide_admin: true,
        valide_agent: false,
        competence_manquante: rec.competence_libelle,
        evaluation_detail_id: null
      });
      toast.success(`Action "${theme}" ajoutée au plan.`);
      refetchPlans();
    } catch (err) {
      toast.error("Erreur lors de l'ajout au plan.");
    }
  };

  const isThemeSelected = (theme) => agentPlans.some(p => p.formation === theme);

  const lastEval = evaluations[0];

  // Build radar data safely from ecarts (more reliable for acquis/requis) or details
  const radarData = useMemo(() => {
    if (!lastEval) return [];
    
    // Priorité aux écarts s'ils existent car ils contiennent déjà le requis et l'acquis
    if (lastEval.ecarts && lastEval.ecarts.length > 0) {
      return lastEval.ecarts.slice(0, 8).map(ec => ({
        competence: ec.competence_libelle || `C${ec.competence_id}`,
        Acquis: ec.niveau_actuel || 0,
        Requis: ec.niveau_requis || 0,
      }));
    }
    
    // Sinon on prend les détails de l'évaluation
    return (lastEval.details || []).slice(0, 8).map(d => ({
      competence: d.competence_libelle || `C${d.competence_id}`,
      Acquis: d.niveau_obtenu || 0,
      Requis: 3,
    }));
  }, [lastEval]);

  if (loadingAgent) return (
    <div className="loading-overlay" style={{ minHeight: '60vh' }}>
      <div className="spinner" />
      <span>Chargement du profil agent…</span>
    </div>
  );

  if (error || !agent) return (
    <div className="empty-state" style={{ minHeight: '60vh' }}>
      <div className="empty-state-title">Agent introuvable</div>
      <div className="empty-state-desc">Matricule : {matricule}</div>
      <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => navigate('/agents')}>
        Retour à la liste
      </button>
    </div>
  );

  const scoreCouverture = lastEval?.score_couverture !== undefined ? lastEval.score_couverture : null;

  const formatDate = (d) => d ? new Date(d).toLocaleDateString('fr-FR') : '—';

  const age = agent.date_naissance
    ? Math.floor((Date.now() - new Date(agent.date_naissance)) / (365.25 * 24 * 3600 * 1000))
    : null;

  return (
    <div>
      {/* Back */}
      <button className="btn btn-ghost btn-sm" onClick={() => navigate('/agents')} style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} /> Retour aux agents
      </button>

      {/* Agent Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card" style={{ marginBottom: 20 }}>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            {/* Avatar */}
            <div className="avatar avatar-xl" style={{
              background: 'linear-gradient(135deg, #1E3A5F, #0EA5E9)',
              fontSize: 28, width: 76, height: 76
            }}>
              {getInitials(agent.nom, agent.prenom)}
            </div>

            {/* Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700 }}>{agent.prenom} {agent.nom}</h2>
                {agent.sexe === 'F' ? (
                  <span className="badge badge-purple">Femme</span>
                ) : (
                  <span className="badge badge-blue">Homme</span>
                )}
                {age && <span className="badge badge-slate">{age} ans</span>}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Briefcase size={13} /> {agent.libelleemploi || agent.emploi || 'Emploi non défini'}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontFamily: 'monospace', background: 'var(--bg)', padding: '1px 6px', borderRadius: 4, border: '1px solid var(--border)' }}>
                    {agent.matricule}
                  </span>
                </span>
                {scoreCouverture !== null && (
                  <span className="badge badge-green" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={13} /> Couverture du poste : {scoreCouverture}%
                  </span>
                )}
                {agent.classementpersonnel && (
                  <span className="badge badge-primary">{agent.classementpersonnel}</span>
                )}
                {agent.date_recrutement && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Calendar size={13} /> Recruté le {formatDate(agent.date_recrutement)}
                  </span>
                )}
              </div>
            </div>

            {/* Quick stats */}
            <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
              {[
                { label: 'Formations', value: formations.length },
                { label: 'Évaluations', value: evaluations.length },
              ].map((s, i) => (
                <div key={i} style={{ textAlign: 'center', padding: '8px 16px', background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>{s.value}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="card">
        <div className="tabs" style={{ padding: '0 20px' }}>
          {TABS.filter(t => t.id !== 'ia' || user?.role === ROLES.ADMIN_RH).map(t => {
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
          {/* --- PROFIL --- */}
          {activeTab === 'profil' && (
            <div className="grid-2" style={{ gap: 24 }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 14, color: 'var(--text-secondary)' }}>Informations personnelles</h3>
                {[
                  ['Matricule', agent.matricule],
                  ['Nom complet', `${agent.prenom} ${agent.nom}`],
                  ['Date de naissance', formatDate(agent.date_naissance)],
                  ['Sexe', agent.sexe === 'F' ? 'Féminin' : 'Masculin'],
                  ['Date de recrutement', formatDate(agent.date_recrutement)],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-sm)', fontSize: 13 }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{k}</span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{v || '—'}</span>
                  </div>
                ))}
              </div>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 14, color: 'var(--text-secondary)' }}>Poste actuel</h3>
                {[
                  ['Code Emploi', agent.emploi],
                  ['Libellé', agent.libelleemploi],
                  ['Classement', agent.classementpersonnel],
                  ['Langues', agent.langues_maitrisees?.length > 0 
                    ? agent.langues_maitrisees.map(l => l.langue).join(', ') 
                    : 'Non renseigné'],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-sm)', fontSize: 13 }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{k}</span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{v || '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* --- FORMATIONS --- */}
          {activeTab === 'formations' && (
            <div>
              <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 style={{ fontSize: 14, fontWeight: 600 }}>Historique des formations ({formations.length})</h3>
              </div>
              {loadingFormations ? (
                <div className="loading-overlay" style={{ minHeight: 150 }}><div className="spinner" /></div>
              ) : formations.length === 0 ? (
                <div className="empty-state">
                  <GraduationCap size={36} className="empty-state-icon" />
                  <div className="empty-state-title">Aucune formation enregistrée</div>
                </div>
              ) : (
                <div className="timeline">
                  {formations.slice(0, 20).map((f, i) => (
                    <div key={i} className="timeline-item">
                      <div className="timeline-dot" style={{ background: i % 2 === 0 ? 'var(--accent)' : 'var(--success)' }} />
                      <div className="timeline-date">
                        {f.date_debut ? new Date(f.date_debut).toLocaleDateString('fr-FR') : '—'}
                        {f.date_fin ? ` → ${new Date(f.date_fin).toLocaleDateString('fr-FR')}` : ''}
                      </div>
                      <div className="timeline-content">{f.theme || 'Formation sans titre'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}


          {/* --- EVALUATIONS --- */}
          {activeTab === 'evaluations' && (
            <div>
              {loadingEvals ? (
                <div className="loading-overlay"><div className="spinner" /></div>
              ) : evaluations.length === 0 ? (
                <div className="empty-state">
                  <ClipboardList size={36} className="empty-state-icon" />
                  <div className="empty-state-title">Aucune évaluation</div>
                  <div className="empty-state-desc">Cet agent n'a pas encore été évalué.</div>
                  <button 
                    className="btn btn-primary" 
                    style={{ marginTop: 16 }}
                    onClick={() => navigate('/evaluations', { state: { createFor: agent.matricule, agentName: `${agent.prenom} ${agent.nom}` } })}
                  >
                    <ClipboardList size={16} /> Évaluer cet agent maintenant
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {evaluations.map((ev, i) => (
                    <div key={i} style={{ padding: '16px', border: '1px solid var(--border)', borderRadius: 10, background: 'var(--bg)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>Évaluation {ev.annee || '—'}</div>
                        <span className={`badge ${ev.statut === 'Validé' ? 'badge-green' : 'badge-slate'}`}>{ev.statut || 'Brouillon'}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        Date : {formatDate(ev.date_eval)} — Évaluateur : {ev.evaluateur || '—'}
                      </div>
                      <div style={{ marginTop: 8, fontSize: 12.5 }}>
                        {ev.details?.length || 0} compétences notées — {ev.ecarts?.length || 0} écarts calculés
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --- COMPÉTENCES (Profil Araignée & Gap Analysis) --- */}
          {activeTab === 'competences' && (
            <div>
              {radarData.length > 0 ? (
                <div>
                  <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>
                    Profil de compétences — Dernière évaluation ({lastEval?.annee})
                  </h3>
                  
                  <div style={{ background: 'var(--bg)', borderRadius: 12, border: '1px solid var(--border)', padding: 16, marginBottom: 24 }}>
                    <ResponsiveContainer width="100%" height={320}>
                      <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                        <PolarGrid stroke="var(--border)" />
                        <PolarAngleAxis dataKey="competence" tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
                        <Radar name="Niveau Acquis" dataKey="Acquis" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.4} strokeWidth={2} />
                        <Radar name="Niveau Requis" dataKey="Requis" stroke="#EF4444" fill="none" strokeWidth={2} strokeDasharray="4 4" />
                        <Tooltip formatter={(v, n) => [v + '/4', n]} />
                        <Legend verticalAlign="top" height={36} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  
                  {/* Tableau du Gap Analysis (Affichage automatique) */}
                  {lastEval?.ecarts && lastEval.ecarts.length > 0 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 32 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                        <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 8 }}>
                          <TrendingUp size={14} /> Résultats Détaillés du Calcul d'Écart
                        </h4>
                        <span className="badge badge-slate" style={{ fontSize: 11 }}>Analyse comparative automatique</span>
                      </div>
                      
                      <div className="table-container" style={{ borderRadius: 12, border: '1px solid var(--border)' }}>
                        <table className="table">
                          <thead>
                            <tr style={{ background: 'var(--bg-slate)' }}>
                              <th style={{ width: '40%' }}>Compétence</th>
                              <th style={{ textAlign: 'center' }}>Niveau Requis</th>
                              <th style={{ textAlign: 'center' }}>Niveau Acquis</th>
                              <th style={{ textAlign: 'center' }}>Écart</th>
                            </tr>
                          </thead>
                          <tbody>
                            {lastEval.ecarts.map((ec, i) => {
                              const diff = (ec.niveau_actuel || 0) - (ec.niveau_requis || 0);
                              return (
                                <tr key={i}>
                                  <td style={{ fontWeight: 600, fontSize: 13 }}>{ec.competence_libelle || `C${ec.competence_id}`}</td>
                                  <td style={{ textAlign: 'center' }}>
                                    <span className="badge badge-slate" style={{ width: 30 }}>{ec.niveau_requis || 0}</span>
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    <span className="badge badge-primary" style={{ width: 30 }}>{ec.niveau_actuel || 0}</span>
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    <span style={{ 
                                      fontWeight: 800, 
                                      color: diff < 0 ? 'var(--danger)' : diff > 0 ? 'var(--success)' : 'var(--text-3)' 
                                    }}>
                                      {diff > 0 ? `+${diff}` : diff}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </motion.div>
                  )}
                </div>
              ) : (
                <div className="empty-state">
                  <Award size={36} className="empty-state-icon" />
                  <div className="empty-state-title">Aucune évaluation avec détails</div>
                  <div className="empty-state-desc">Créez une évaluation avec notation des compétences pour afficher le radar et le gap.</div>
                </div>
              )}
            </div>
          )}


          {/* --- RECOMMANDATIONS --- */}
          {activeTab === 'recommendations' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Lightbulb size={18} color="var(--warning)" /> Moteur IA - Suggestions (Top 3)
                </h3>
                <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Cliquez sur une formation pour la valider</span>
              </div>

              {/* Manual Entry Section - Enhanced Premium UI */}
              <div style={{ 
                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.08) 0%, rgba(14, 165, 233, 0.05) 100%)', 
                border: '1px solid rgba(99, 102, 241, 0.2)', 
                borderRadius: '16px', 
                padding: '20px', 
                marginBottom: '28px',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.02)',
                backdropFilter: 'blur(8px)',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{ position: 'absolute', top: '-20%', left: '-5%', width: '150px', height: '150px', background: 'radial-gradient(circle, rgba(99, 102, 241, 0.1) 0%, transparent 70%)', filter: 'blur(40px)', pointerEvents: 'none' }} />
                
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '800', marginBottom: '12px', color: 'var(--accent)', letterSpacing: '0.02em' }}>
                  <TrendingUp size={14} /> Saisie manuelle d'une competences / besoin spécifique
                </label>
                
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--accent)', opacity: 0.6, transition: 'all 0.3s' }} />
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="Ex: Habilitation électrique, Management agile, Python..." 
                      style={{ 
                        paddingLeft: '44px',
                        height: '48px',
                        borderRadius: '14px',
                        border: '1px solid var(--border)',
                        background: 'rgba(255, 255, 255, 0.9)',
                        boxShadow: 'var(--shadow-sm)',
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        fontSize: '14px'
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = 'var(--accent)';
                        e.target.style.boxShadow = '0 0 0 4px rgba(99, 102, 241, 0.15), var(--shadow-md)';
                        e.target.style.background = '#fff';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = 'var(--border)';
                        e.target.style.boxShadow = 'var(--shadow-sm)';
                        e.target.style.background = 'rgba(255, 255, 255, 0.9)';
                      }}
                      value={manualQuery}
                      onChange={(e) => setManualQuery(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleManualRecommend()}
                    />
                  </div>
                  <motion.button 
                    whileHover={{ scale: 1.02, translateY: -1 }}
                    whileTap={{ scale: 0.98 }}
                    className="btn" 
                    style={{ 
                      height: '48px',
                      padding: '0 24px',
                      borderRadius: '14px',
                      background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-mid) 100%)',
                      color: '#fff',
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)',
                      fontWeight: '700',
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                    onClick={handleManualRecommend}
                    disabled={adHocRec.isPending || !manualQuery.trim()}
                  >
                    {adHocRec.isPending ? <div className="spinner-sm" /> : <Sparkles size={18} />}
                    Recommander
                  </motion.button>
                </div>

                {manualResults && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 20 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Target size={14} color="var(--accent)" /> Résultats pour "{manualQuery}" :
                    </div>
                    {manualResults.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Aucun thème correspondant trouvé.</div>
                    ) : (
                      <div className="grid-2" style={{ gap: 10 }}>
                        {manualResults.map((m, i) => {
                          const active = isThemeSelected(m.theme);
                          return (
                            <button 
                              key={i} 
                              onClick={() => !active && handleSelectRecommendation({ competence_libelle: manualQuery }, m.theme)}
                              disabled={active}
                              style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border)',
                                background: active ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg)',
                                color: active ? 'var(--success)' : 'var(--text-primary)',
                                fontSize: 12, fontWeight: 600, transition: 'all 0.2s', textAlign: 'left'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                {active ? <CheckCircle2 size={14} /> : <PlusCircle size={14} color="var(--accent)" />}
                                {getThemeLabel(m.theme)}
                              </div>
                              {active && <span style={{ fontSize: 10, fontWeight: 800 }}>SÉLECTIONNÉ</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                      <button 
                        className="btn btn-ghost btn-sm" 
                        style={{ fontSize: 11 }}
                        onClick={() => { setManualResults(null); setManualQuery(''); }}
                      >
                        Effacer les résultats
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>
              
              {loadingRecs ? (
                <div className="loading-overlay" style={{ minHeight: 150 }}><div className="spinner" /></div>
              ) : recommendations.length === 0 ? (
                <div className="empty-state">
                  <CheckCircle2 size={36} className="empty-state-icon" style={{ color: 'var(--success)' }} />
                  <div className="empty-state-title">Aucun écart critique détecté</div>
                  <div className="empty-state-desc">Toutes les compétences sont à un niveau satisfaisant ou aucun calcul d'écart n'a été effectué.</div>
                  <button className="btn btn-ghost btn-sm" onClick={() => setActiveTab('competences')}>
                    Vérifier les écarts
                  </button>
                </div>
              ) : (
                <div className="grid-2" style={{ gap: 16 }}>
                  {/* Dédoublonnage : garder une seule entrée par compétence */}
                  {Array.from(
                    recommendations.reduce((map, rec) => {
                      const key = rec.competence_id ?? rec.competence_libelle;
                      if (!map.has(key)) map.set(key, rec);
                      return map;
                    }, new Map()).values()
                  ).map((rec, idx) => (
                    <motion.div 
                      key={idx}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.05 }}
                      style={{ 
                        padding: 16, 
                        borderRadius: 12, 
                        border: '1px solid var(--border)', 
                        background: 'linear-gradient(145deg, var(--bg), var(--bg-hover))',
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      <div style={{ position: 'absolute', top: 0, left: 0, width: 4, height: '100%', background: 'var(--warning)' }} />
                      <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 4, color: 'var(--text-primary)' }}>
                        {rec.competence_libelle}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 12 }}>
                        Écart critique identifié : <span style={{ color: 'var(--danger)', fontWeight: 700 }}>{Math.round(rec.ecart_normalise * 100)}%</span>
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {rec.themes_suggeres.length > 0 ? (
                          rec.themes_suggeres.map((t, i) => {
                            const active = isThemeSelected(t);
                            return (
                              <button 
                                key={i} 
                                onClick={() => !active && handleSelectRecommendation(rec, t)}
                                disabled={active}
                                style={{
                                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                  padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)',
                                  background: active ? 'rgba(16, 185, 129, 0.1)' : 'var(--surface)',
                                  color: active ? 'var(--success)' : 'var(--text-primary)',
                                  fontSize: 12, fontWeight: 600, cursor: active ? 'default' : 'pointer',
                                  transition: 'all 0.2s', width: '100%', textAlign: 'left'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  {active ? <CheckCircle2 size={14} /> : <BookOpen size={14} style={{ color: 'var(--accent)' }} />}
                                  {getThemeLabel(t)}
                                </div>
                                {active && <span style={{ fontSize: 10, fontWeight: 800 }}>SÉLECTIONNÉ</span>}
                              </button>
                            );
                          })
                        ) : (
                          <div style={{ padding: 10, background: 'var(--gray-50)', borderRadius: 8, fontSize: 11.5, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
                             Aucun thème spécifique. Famille : {rec.famille_detectee}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --- ANALYSE IA (Modèle Prédictif) --- */}
          {activeTab === 'ia' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <div>
                  <h3 style={{ fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-primary)' }}>
                    <Brain size={24} color="#8B5CF6" /> Copilote IA — Prédiction d'Attrition
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
                    Ce diagnostic est généré par un modèle {modelInfo?.model_name || 'Ensemble XGBoost + LightGBM'} propulsé par l'Intelligence Artificielle.
                  </p>
                </div>
                <div style={{ background: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.2)', padding: '6px 12px', borderRadius: 8, fontSize: 11, fontWeight: 700, color: '#8B5CF6' }}>
                  🧠 MOTEUR ACTIF
                </div>
              </div>

              {loadingAi ? (
                <div className="loading-overlay" style={{ minHeight: 200 }}><div className="spinner" style={{ borderColor: '#8B5CF6', borderRightColor: 'transparent' }} /></div>
              ) : !aiPrediction ? (
                <div className="empty-state">
                  <Brain size={40} className="empty-state-icon" style={{ color: 'var(--text-muted)' }} />
                  <div className="empty-state-title">Analyse IA Indisponible</div>
                  <div className="empty-state-desc">Le modèle n'a pas pu traiter le profil de cet agent (données insuffisantes).</div>
                </div>
              ) : (
                <div className="grid-2" style={{ gap: 24 }}>
                  {/* Carte Principale du Risque */}
                  <div style={{ 
                    background: 'linear-gradient(145deg, #111827, #1F2937)', 
                    borderRadius: 16, 
                    padding: 24, 
                    color: 'white',
                    position: 'relative',
                    overflow: 'hidden',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                    border: `1px solid ${aiPrediction.risk_color}40`
                  }}>
                    <div style={{ position: 'absolute', top: -50, right: -50, width: 150, height: 150, background: aiPrediction.risk_color, filter: 'blur(80px)', opacity: 0.5 }} />
                    
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255,255,255,0.6)', textTransform: 'none', letterSpacing: 0, marginBottom: 12 }}>
                      Diagnostic IA
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginBottom: 20 }}>
                      <div style={{ fontSize: 56, fontWeight: 900, lineHeight: 1, color: 'white' }}>
                        {Math.round(aiPrediction.departure_proba * 100)}<span style={{ fontSize: 24, color: 'rgba(255,255,255,0.4)' }}>%</span>
                      </div>
                      <div style={{ marginBottom: 8 }}>
                        <span style={{ background: `${aiPrediction.risk_color}25`, color: aiPrediction.risk_color, padding: '4px 12px', borderRadius: 6, fontSize: 14, fontWeight: 800, border: `1px solid ${aiPrediction.risk_color}60` }}>
                          Risque {aiPrediction.departure_risk}
                        </span>
                      </div>
                    </div>

                    <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 1.6, marginBottom: 28 }}>
                      L'intelligence artificielle estime que cet agent présente une probabilité de <strong>{Math.round(aiPrediction.departure_proba * 100)}%</strong> de quitter l'entreprise volontairement.
                    </p>

                    <div style={{ height: 8, background: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.3)' }}>
                      <motion.div 
                        initial={{ width: 0 }} 
                        animate={{ width: `${aiPrediction.departure_proba * 100}%` }} 
                        transition={{ duration: 1.5, ease: 'easeOut' }}
                        style={{ 
                          height: '100%', 
                          background: aiPrediction.risk_color, 
                          borderRadius: 4,
                          boxShadow: `0 0 12px ${aiPrediction.risk_color}80`
                        }} 
                      />
                    </div>
                  </div>

                  {/* Analyse des Facteurs Métiers */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
                      <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)' }}>
                        <Target size={16} color="var(--accent)" /> Indicateurs d'Explicabilité
                      </h4>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {aiPrediction.shap_explanation && Object.keys(aiPrediction.shap_explanation).length > 0 ? (
                          Object.entries(aiPrediction.shap_explanation).map(([key, val], idx) => {
                            const isPositiveImpact = val > 0; // Augmente le risque
                            const theme = isPositiveImpact ? 
                              { bg: 'rgba(239, 68, 68, 0.05)', text: 'var(--danger)', border: 'rgba(239, 68, 68, 0.15)', label: 'Augmente le risque' } : 
                              { bg: 'rgba(16, 185, 129, 0.05)', text: 'var(--success)', border: 'rgba(16, 185, 129, 0.15)', label: 'Réduit le risque' };

                            // Formattation du nom de la feature
                            const label = key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

                            return (
                              <div key={idx} style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'center', 
                                padding: '10px 14px', 
                                background: theme.bg, 
                                borderRadius: 8, 
                                border: `1px solid ${theme.border}`,
                                transition: 'transform 0.2s'
                              }}>
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                  <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{label}</span>
                                  <span style={{ fontSize: 10, color: theme.text, fontWeight: 600, textTransform: 'uppercase' }}>{theme.label}</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <div style={{ height: 4, width: 40, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                                    <div style={{ height: '100%', width: `${Math.min(Math.abs(val) * 100, 100)}%`, background: theme.text }} />
                                  </div>
                                  <span style={{ fontSize: 13, fontWeight: 800, color: theme.text, minWidth: 40, textAlign: 'right' }}>
                                    {val > 0 ? '+' : ''}{Math.round(val * 100) / 100}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          [
                            { 
                              label: 'Ancienneté dans le poste', 
                              value: `${aiPrediction.features?.anciennete ?? agent.anciennete ?? 0} ans`, 
                              status: (aiPrediction.features?.anciennete ?? 0) > 8 ? 'success' : 'info'
                            },
                            { 
                              label: 'Historique des formations', 
                              value: `${aiPrediction.features?.nb_formations ?? formations.length} suivies`, 
                              status: (aiPrediction.features?.nb_formations ?? formations.length) === 0 ? 'warning' : 'success' 
                            },
                            { 
                              label: 'Dernière performance', 
                              value: (lastEval ? `${scoreCouverture || 0}% couverture` : 'Non évalué'), 
                              status: lastEval ? 'success' : 'danger' 
                            },
                            { 
                              label: 'Évolution salariale (Promotions)', 
                              value: `${aiPrediction.features?.historique_promotions ?? 0} promotions`, 
                              status: (aiPrediction.features?.historique_promotions ?? 0) > 0 ? 'success' : ((aiPrediction.features?.anciennete ?? 0) > 4 ? 'warning' : 'info')
                            }
                          ].map((fact, idx) => {
                            const colors = {
                              success: { bg: 'rgba(16, 185, 129, 0.08)', text: 'var(--success)', border: 'rgba(16, 185, 129, 0.2)' },
                              danger: { bg: 'rgba(239, 68, 68, 0.08)', text: 'var(--danger)', border: 'rgba(239, 68, 68, 0.2)' },
                              warning: { bg: 'rgba(245, 158, 11, 0.08)', text: 'var(--warning)', border: 'rgba(245, 158, 11, 0.2)' },
                              info: { bg: 'rgba(14, 165, 233, 0.08)', text: 'var(--info)', border: 'rgba(14, 165, 233, 0.2)' }
                            };
                            const theme = colors[fact.status] || colors.info;

                            return (
                              <div key={idx} style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'center', 
                                padding: '10px 14px', 
                                background: theme.bg, 
                                borderRadius: 8, 
                                border: `1px solid ${theme.border}` 
                              }}>
                                <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>{fact.label}</span>
                                <span style={{ fontSize: 13, fontWeight: 700, color: theme.text }}>{fact.value}</span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                    
                    <div style={{ padding: 16, borderRadius: 12, border: '1px dashed var(--border)', background: 'var(--surface)', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>💡 Conseil IA : </span> 
                      {aiPrediction.departure_proba > 0.45 
                        ? "Cet agent présente des signaux de démotivation ou de stagnation. Un entretien professionnel et une proposition de mobilité ou de formation certifiante sont fortement recommandés pour le fidéliser." 
                        : "Le profil est stable. Continuez de suivre son plan de développement pour maintenir son engagement."}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

        </div>
      </div>
    </div>
  );
};

export default AgentDetail;

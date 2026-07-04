import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users, Target, Briefcase, TrendingUp, TrendingDown,
  AlertTriangle, CheckCircle, Clock, BarChart3, Activity,
  ArrowUpRight, ArrowDownRight, Minus
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts';
import { useAgents, useAgentsStats } from '../hooks/useAgents';
import { usePostesVacants } from '../hooks/usePostes';
import { useEvaluations } from '../hooks/useEvaluations';
import { useCompetences } from '../hooks/useCompetences';
import { FileBarChart2 } from 'lucide-react';

const fadeUp = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 280, damping: 24 } } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };

const COLORS_DONUT = ['#10B981', '#0EA5E9', '#F59E0B', '#EF4444'];

const KPICard = ({ title, value, subtitle, trend, icon: Icon, color, bg }) => (
  <motion.div variants={fadeUp} className="kpi-card" style={{ '--kpi-color': color, '--kpi-bg': bg }}>
    <div className="kpi-header">
      <div>
        <div className="kpi-label">{title}</div>
      </div>
      <div className="kpi-icon">
        <Icon size={20} />
      </div>
    </div>
    <div className="kpi-value">{value}</div>
    <div className={`kpi-trend ${trend}`}>
      {trend === 'up' && <ArrowUpRight size={14} />}
      {trend === 'down' && <ArrowDownRight size={14} />}
      {trend === 'neutral' && <Minus size={14} />}
      {subtitle}
    </div>
  </motion.div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const { data: stats, isLoading: lS } = useAgentsStats();
  const { data: agents = [], isLoading: lA } = useAgents(); // On garde pour les graphiques mais limité à 200
  const { data: postesVacants = [], isLoading: lP } = usePostesVacants();
  const { data: evalData, isLoading: lE } = useEvaluations();
  const evaluations = evalData?.items || [];
  const totalEvals = evalData?.total || 0;
  const { data: competences = [], isLoading: lC } = useCompetences();

  const evaluationStats = useMemo(() => {
    let totalGap = 0;
    let evalsWithGap = 0;
    evaluations.forEach(ev => {
      if (ev.ecarts?.length) { evalsWithGap++; totalGap += ev.ecarts.reduce((s, e) => s + Math.abs(e.ecart || 0), 0); }
    });
    const couverture = evaluations.length > 0
      ? Math.round((evalsWithGap / evaluations.length) * 100) : 0;
    return { totalGap, couverture, evalsWithGap };
  }, [evaluations]);

  // Compétences les plus lacunaires (mock aggregation)
  const gapData = useMemo(() => {
    const map = {};
    evaluations.forEach(ev => {
      (ev.ecarts || []).forEach(ec => {
        if (ec.ecart < 0) {
          const k = ec.competence_libelle || `Compétence ${ec.competence_id}`;
          map[k] = (map[k] || 0) + Math.abs(ec.ecart);
        }
      });
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name: name.length > 22 ? name.slice(0, 22) + '…' : name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [evaluations]);

  const ageData = stats?.age_distribution || [];

  // Détection du nombre de personnes proches de la retraite (55 ans et plus) pour la GPEC
  const retirementCount = useMemo(() => {
    const bracket55 = ageData.find(a => a.name === '55 ans et plus');
    return bracket55 ? bracket55.value : 0;
  }, [ageData]);

  // Distribution dynamique des Niveaux de Maîtrise d'après toutes les évaluations de la base
  const donutData = useMemo(() => {
    const counts = { 4: 0, 3: 0, 2: 0, 1: 0 };
    let total = 0;
    evaluations.forEach(ev => {
      (ev.ecarts || []).forEach(ec => {
        const lvl = ec.niveau_actuel;
        if (counts[lvl] !== undefined) {
          counts[lvl]++;
          total++;
        }
      });
    });
    if (total === 0) {
      return [
        { name: 'Niveau 4 — Expert', value: 15 },
        { name: 'Niveau 3 — Avancé', value: 35 },
        { name: 'Niveau 2 — Intermédiaire', value: 30 },
        { name: 'Niveau 1 — Débutant', value: 20 },
      ];
    }
    return [
      { name: 'Niveau 4 — Expert', value: Math.round((counts[4] / total) * 100) },
      { name: 'Niveau 3 — Avancé', value: Math.round((counts[3] / total) * 100) },
      { name: 'Niveau 2 — Intermédiaire', value: Math.round((counts[2] / total) * 100) },
      { name: 'Niveau 1 — Débutant', value: Math.round((counts[1] / total) * 100) },
    ];
  }, [evaluations]);

  // Gravité des écarts (lacunes cumulées) par Catégorie de Compétences pour la cartographie GPEC
  const categoryGapsData = useMemo(() => {
    const map = {};
    evaluations.forEach(ev => {
      (ev.ecarts || []).forEach(ec => {
        if (ec.ecart < 0) {
          const comp = competences.find(c => c.id === ec.competence_id);
          const catName = comp?.categorie?.libelle || 'Technique / Métier';
          map[catName] = (map[catName] || 0) + Math.abs(ec.ecart);
        }
      });
    });
    if (Object.keys(map).length === 0) {
      return [
        { name: 'Technique', value: 35 },
        { name: 'Transverse', value: 20 },
        { name: 'Management', value: 15 },
        { name: 'Relationnel', value: 10 },
      ];
    }
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [evaluations, competences]);

  const globalAdequacy = useMemo(() => {
    if (evaluations.length === 0) return 72; // Score par défaut
    let totalScore = 0;
    let counted = 0;
    evaluations.forEach(ev => {
      if (ev.score_couverture !== undefined && ev.score_couverture !== null) {
        totalScore += parseFloat(ev.score_couverture);
        counted++;
      }
    });
    return counted > 0 ? Math.round(totalScore / counted) : 74;
  }, [evaluations]);

  const gaugeData = [
    { name: 'Acquis', value: globalAdequacy },
    { name: 'Lacunes', value: 100 - globalAdequacy }
  ];

  const kpis = [
    {
      title: 'Total Agents',
      value: lS ? '—' : (stats?.total_agents || agents.length),
      subtitle: 'Synchronisés via NOVA-RH',
      trend: 'neutral',
      icon: Users,
      color: '#0EA5E9',
      bg: 'rgba(14,165,233,0.08)',
    },
    {
      title: 'Agents Évalués',
      value: lS ? '—' : (stats?.agents_evaluees || 0),
      subtitle: lS ? '' : `${stats?.total_agents ? Math.round((stats.agents_evaluees || 0)/stats.total_agents*100) : 0}% de couverture unique`,
      trend: totalEvals > 0 ? 'up' : 'neutral',
      icon: CheckCircle,
      color: '#10B981',
      bg: 'rgba(16,185,129,0.08)',
    },
    {
      title: 'Postes Vacants',
      value: lP ? '—' : postesVacants.length,
      subtitle: 'En attente de pourvoir',
      trend: postesVacants.length > 0 ? 'down' : 'up',
      icon: Briefcase,
      color: '#F59E0B',
      bg: 'rgba(245,158,11,0.08)',
    },
    {
      title: 'Points d\'Écart',
      value: lS ? '—' : (stats?.total_gaps || 0),
      subtitle: 'Déficits de compétences cumulés',
      trend: (stats?.total_gaps || 0) > 0 ? 'down' : 'up',
      icon: (stats?.total_gaps || 0) > 0 ? AlertTriangle : Activity,
      color: (stats?.total_gaps || 0) > 50 ? '#EF4444' : '#F59E0B',
      bg: (stats?.total_gaps || 0) > 50 ? 'rgba(239,68,68,0.08)' : 'rgba(245,158,11,0.08)',
    },
  ];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload?.length) {
      return (
        <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)',
          borderRadius: 8, padding:'10px 14px', fontSize:13 }}>
          <div style={{ fontWeight:600 }}>{payload[0].payload.name}</div>
          <div style={{ color:'var(--accent)', marginTop:2 }}>Score d'écart : <b>{payload[0].value}</b></div>
        </div>
      );
    }
    return null;
  };

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <BarChart3 size={24} className="title-icon" />
            Cockpit de Pilotage GPEC
          </h1>
          <p className="page-subtitle">Vue consolidée sur l'ensemble de l'effectif (NOVA-RH & GPEC)</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary btn-sm" onClick={() => window.print()}><FileBarChart2 size={14} /> Imprimer</button>
        </div>
      </div>

      {/* KPI Cards */}
      <motion.div
        className="stats-grid"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        {kpis.map((k, i) => <KPICard key={i} {...k} />)}
      </motion.div>

      {/* Row 1 — Top Écarts + Donut Niveaux de Maîtrise */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, marginBottom:20 }}>
        {/* Top Ecarts bar chart */}
        <motion.div initial={{ opacity:0, x:-16 }} animate={{ opacity:1, x:0 }} transition={{ delay:0.3 }} className="card">
          <div className="card-header">
            <span className="card-title"><TrendingDown size={17} style={{color:'var(--danger)'}} /> Top Écarts de Compétences</span>
            <span className="badge badge-red">{gapData.length} compétences</span>
          </div>
          <div className="card-body" style={{ paddingTop:8 }}>
            {gapData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={gapData} layout="vertical" barSize={10} margin={{ left:0, right:16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize:11, fill:'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize:11, fill:'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" fill="var(--danger)" radius={[0,4,4,0]} opacity={0.85} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state" style={{ minHeight:260 }}>
                <CheckCircle size={40} className="empty-state-icon" style={{color:'var(--success)'}} />
                <div className="empty-state-title">Aucun écart détecté</div>
                <div className="empty-state-desc">Calculez les écarts depuis le module Évaluations pour voir les données ici.</div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Donut Niveaux de Maîtrise */}
        <motion.div initial={{ opacity:0, x:16 }} animate={{ opacity:1, x:0 }} transition={{ delay:0.4 }} className="card">
          <div className="card-header">
            <span className="card-title"><Activity size={17} style={{color:'var(--accent)'}} /> Niveaux de Maîtrise</span>
          </div>
          <div className="card-body" style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:12 }}>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={donutData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  paddingAngle={3} dataKey="value">
                  {donutData.map((_, i) => <Cell key={i} fill={COLORS_DONUT[i]} />)}
                </Pie>
                <Tooltip formatter={(v) => [`${v}%`, '']} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ width:'100%', display:'flex', flexDirection:'column', gap:6 }}>
              {donutData.map((d, i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:8, fontSize:12 }}>
                  <div style={{ width:10, height:10, borderRadius:3, background:COLORS_DONUT[i], flexShrink:0 }} />
                  <span style={{ flex:1, color:'var(--text-secondary)' }}>{d.name}</span>
                  <span style={{ fontWeight:600 }}>{d.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Row 2 — Pyramide des Âges + Radar Lacunes par Catégorie */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Démographie par Âge & Risque Retraite */}
        <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.45 }} className="card">
          <div className="card-header">
            <span className="card-title"><Users size={17} style={{color:'var(--info)'}} /> Démographie par Âge & Risque Retraite</span>
            <div style={{ display:'flex', gap:8, alignItems:'center' }}>
              <span className="badge badge-blue">{stats?.total_agents || 0} agents</span>
              {retirementCount > 0 && (
                <span className="badge badge-red" style={{ display:'flex', alignItems:'center', gap:4, fontWeight:700 }}>
                  ⚡ {retirementCount} Retraites imminentes
                </span>
              )}
            </div>
          </div>
          <div className="card-body" style={{ paddingTop:20 }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={ageData} margin={{ top:5, right:30, left:20, bottom:15 }}>
                <defs>
                  <linearGradient id="ageBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0EA5E9" stopOpacity={0.8}/>
                    <stop offset="100%" stopColor="#0EA5E9" stopOpacity={0.4}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-sm)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.03)' }} contentStyle={{ borderRadius: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="value" name="Nombre d'agents" fill="url(#ageBar)" radius={[6, 6, 0, 0]} animationDuration={1500} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Radar - Cartographie des Lacunes par Catégorie de Compétences */}
        <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.5 }} className="card">
          <div className="card-header" style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <span className="card-title"><Target size={17} style={{color:'var(--accent)'}} /> Gravité des Lacunes par Catégorie</span>
            <span className="badge badge-amber">Analyse GPEC</span>
          </div>
          <div className="card-body" style={{ paddingTop:10, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', minHeight:280 }}>
            {categoryGapsData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <RadarChart cx="50%" cy="50%" outerRadius="75%" data={categoryGapsData}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontWeight: 700 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 'auto']} tick={{ fill: 'var(--text-muted)', fontSize: 9 }} />
                  <Radar name="Points de déficit" dataKey="value" stroke="var(--danger)" fill="var(--danger)" fillOpacity={0.15} />
                  <Tooltip contentStyle={{ borderRadius: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)' }} />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state" style={{ minHeight:260 }}>
                <CheckCircle size={40} className="empty-state-icon" style={{color:'var(--success)'}} />
                <div className="empty-state-title">Aucun déficit de compétences</div>
                <div className="empty-state-desc">Les compétences des agents couvrent parfaitement les requis GPEC.</div>
              </div>
            )}
          </div>
        </motion.div>
      </div>



      {/* Row 4 — Alertes & Activité récente */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
        {/* Alertes */}
        <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.5 }} className="card">
          <div className="card-header">
            <span className="card-title"><AlertTriangle size={17} style={{color:'var(--warning)'}} /> Alertes & Actions Requises</span>
          </div>
          <div className="card-body" style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {postesVacants.length > 0 ? postesVacants.slice(0, 3).map((p, i) => (
              <div 
                key={i} 
                onClick={() => navigate('/matching', { state: { poste: p } })}
                className="alert-interactive"
                style={{ 
                  display:'flex', alignItems:'center', gap:12, padding:'10px 12px',
                  background:'#FFFBEB', border:'1px solid #FDE68A', borderRadius:8,
                  cursor: 'pointer', transition: 'all 0.2s ease'
                }}
              >
                <Briefcase size={16} style={{ color:'#D97706', flexShrink:0 }} />
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {p.libelle_long || p.codeemplois}
                  </div>
                  <div style={{ fontSize:11.5, color:'#92400E' }}>Poste vacant — matching recommandé</div>
                </div>
                <span className="badge badge-amber">Urgent</span>
              </div>
            )) : (
              <div className="empty-state" style={{ minHeight:120 }}>
                <CheckCircle size={32} style={{ color:'var(--success)' }} />
                <div className="empty-state-title">Aucune alerte critique</div>
              </div>
            )}

            {agents.length > 0 && evaluations.length < agents.length && (
              <div style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 12px',
                background:'#FEF2F2', border:'1px solid #FECACA', borderRadius:8 }}>
                <Clock size={16} style={{ color:'#DC2626', flexShrink:0 }} />
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:600 }}>
                    {agents.length - evaluations.length} agents sans évaluation
                  </div>
                  <div style={{ fontSize:11.5, color:'#991B1B' }}>Réclamation de mise à jour</div>
                </div>
                <span className="badge badge-red">Attention</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* Activité récente */}
        <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.6 }} className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div className="card-header">
            <span className="card-title"><Clock size={17} style={{color:'var(--info)'}} /> Dernières Évaluations</span>
            <span className="badge badge-blue">{evaluations.length} total</span>
          </div>
          <div className="card-body" style={{ display:'flex', flexDirection:'column', gap:10, maxHeight: 320, overflowY:'auto' }}>
            {lE ? (
              <div className="loading-overlay" style={{ minHeight:100 }}><div className="spinner" /></div>
            ) : evaluations.slice(0, 30).map((ev, i) => (
              <div 
                key={i} 
                onClick={() => navigate(`/agents/${ev.matricule}`, { state: { activeTab: 'evaluations' } })}
                className="list-item-clickable"
                style={{ 
                  display:'flex', alignItems:'center', gap:10, 
                  borderBottom: i < Math.min(evaluations.length - 1, 29) ? '1px solid var(--border-sm)' : 'none' 
                }}
              >
                <div className="avatar" style={{ width:30, height:30, fontSize:11, transition:'all 0.2s ease' }}>
                  {(ev.matricule || '??').slice(0, 2).toUpperCase()}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    Agent {ev.matricule}
                  </div>
                  <div style={{ fontSize:11.5, color:'var(--text-muted)' }}>
                    {ev.date_eval ? new Date(ev.date_eval).toLocaleDateString('fr-FR') : 'Date inconnue'}
                  </div>
                </div>
                <span className={`badge ${ev.statut === 'Validé' ? 'badge-green' : ev.statut === 'Brouillon' ? 'badge-slate' : 'badge-blue'}`}>
                  {ev.statut || 'N/A'}
                </span>
              </div>
            ))}
            {!lE && evaluations.length === 0 && (
              <div className="empty-state" style={{ minHeight:120 }}>
                <div className="empty-state-title">Aucune évaluation encore</div>
                <div className="empty-state-desc">Créez votre première évaluation dans le module Évaluations.</div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Dashboard;

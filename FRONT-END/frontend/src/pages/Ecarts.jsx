import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Zap, Filter, Download, Search, AlertTriangle, CheckCircle, XCircle, ChevronRight, Lock } from 'lucide-react';
import { useEvaluations } from '../hooks/useEvaluations';
import { useCompetences } from '../hooks/useCompetences';
import { useAuth } from '../context/AuthContext';

const ECART_LEVELS = [
  { label: 'Tous', value: null },
  { label: 'Conforme (≥ 0%)', value: 0 },
  { label: 'Modéré (entre 0 et -49%)', value: -1 },
  { label: 'Critique (≤ -50%)', value: -50 },
];

const GapBadge = ({ pct }) => {
  if (pct >= 0) return <span className="badge badge-green" style={{ fontSize: 13, fontWeight: 700 }}>✓ {pct}%</span>;
  if (pct > -50) return <span className="badge badge-amber" style={{ fontSize: 13, fontWeight: 700 }}>{pct}%</span>;
  return <span className="badge badge-red" style={{ fontSize: 13, fontWeight: 700 }}>{pct}%</span>;
};

const AgentGapRow = ({ agent, search }) => {
  const [expanded, setExpanded] = useState(false);

  // Filtrer les écarts internes si une recherche est active sur les compétences
  const internalFiltered = agent.ecarts.filter(ec =>
    !search || ec.competenceLibelle?.toLowerCase().includes(search.toLowerCase())
  );

  if (search && internalFiltered.length === 0 && !agent.matricule.toLowerCase().includes(search.toLowerCase())) {
    return null;
  }

  return (
    <>
      <tr
        className={`master-row ${expanded ? 'active' : ''}`}
        onClick={() => setExpanded(!expanded)}
        style={{ cursor: 'pointer', transition: 'background 0.2s' }}
      >
        <td style={{ width: 40 }}>
          <ChevronRight size={18} style={{
            transform: expanded ? 'rotate(90deg)' : 'none',
            transition: 'transform 0.2s',
            color: 'var(--text-3)'
          }} />
        </td>
        <td style={{ minWidth: 200 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-1)' }}>
              {agent.nom} {agent.prenom}
            </span>
            <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-3)' }}>
              Matricule: {agent.matricule}
            </span>
          </div>
        </td>
        <td style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>
            {agent.scoreCouverture}%
          </div>
        </td>
        <td style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <div title="Critique" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--danger)', fontSize: 13, fontWeight: 600 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--danger)' }} /> {agent.stats.critical}
            </div>
            <div title="Modéré" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--warning)', fontSize: 13, fontWeight: 600 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--warning)' }} /> {agent.stats.moderate}
            </div>
            <div title="Conforme" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--success)', fontSize: 13, fontWeight: 600 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }} /> {agent.stats.ok}
            </div>
          </div>
        </td>
        <td style={{ textAlign: 'center' }}>
          {agent.stats.critical > 0 ? (
            <span className="badge badge-red" style={{ padding: '4px 10px' }}><AlertTriangle size={12} /> Action requise</span>
          ) : (
            <span className="badge badge-green" style={{ padding: '4px 10px' }}>Profil Stable</span>
          )}
        </td>
      </tr>

      {expanded && (
        <tr>
          <td colSpan={5} style={{ padding: '0 0 16px 0', background: 'rgba(248,250,252,0.4)' }}>
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              style={{ padding: '12px 20px 12px 60px' }}
            >
              <table className="table sub-table" style={{ background: 'white', borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-body)' }}>
                    <th style={{ fontSize: 11 }}>Compétence</th>
                    <th style={{ fontSize: 11 }}>Catégorie</th>
                    <th style={{ textAlign: 'center', fontSize: 11 }}>Requis</th>
                    <th style={{ textAlign: 'center', fontSize: 11 }}>Acquis</th>
                    <th style={{ textAlign: 'center', fontSize: 11 }}>Écart (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {internalFiltered.map((ec, idx) => (
                    <tr key={idx}>
                      <td style={{ fontSize: 12.5, fontWeight: 500 }}>{ec.competenceLibelle}</td>
                      <td><span className="badge badge-blue" style={{ fontSize: 10 }}>{ec.categorie}</span></td>
                      <td style={{ textAlign: 'center' }}>
                        <div className="skill-level" style={{ justifyContent: 'center' }}>
                          {[1, 2, 3, 4].map(n => (
                            <div key={n} className={`skill-dot ${n <= ec.niveau_requis ? 'active' : ''}`} />
                          ))}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div className="skill-level" style={{ justifyContent: 'center' }}>
                          {[1, 2, 3, 4].map(n => (
                            <div key={n} className={`skill-dot ${n <= ec.niveau_actuel ? (ec.niveau_actuel >= ec.niveau_requis ? 'active-green' : 'active-amber') : ''}`} />
                          ))}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <GapBadge pct={ec.pct} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          </td>
        </tr>
      )}
    </>
  );
};

const EcartsPage = () => {
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState(null);
  const [page, setPage] = useState(1);
  const limit = 20;
  const skip = (page - 1) * limit;

  // Accès restreint si pas de permission de lecture
  if (!can('ecarts', 'read')) {
    return (
      <div style={{ padding: '40px 20px', display: 'flex', justifyContent: 'center' }}>
        <div className="card" style={{ maxWidth: 500, width: '100%', textAlign: 'center', padding: '40px 24px', border: '1px solid var(--border)', borderRadius: 'var(--r-2xl)' }}>
          <div style={{ 
            width: 64, height: 64, borderRadius: '50%', 
            background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px', color: 'var(--danger)'
          }}>
            <Lock size={28} />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-1)', marginBottom: 10 }}>Accès Restreint</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6, margin: '0 0 24px 0' }}>
            Vous ne disposez pas des permissions requises pour consulter le module **Analyse des Écarts GPEC**. Ce privilège est réservé à la Direction des Ressources Humaines (Admin RH).
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => window.history.back()} style={{ minWidth: 120 }}>
              Retour
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { data, isLoading: lE } = useEvaluations(skip, limit);
  const evaluations = data?.items || [];
  const totalItems = data?.total || 0;
  const totalPages = Math.ceil(totalItems / limit);

  const { data: competences = [], isLoading: lC } = useCompetences();

  const groupedData = useMemo(() => {
    return evaluations.map(ev => {
      const agentEcarts = (ev.ecarts || []).map(ec => {
        const comp = competences.find(c => c.id === ec.competence_id);
        return {
          ...ec,
          competenceLibelle: comp?.libelle || `Compétence ${ec.competence_id}`,
          categorie: comp?.categorie?.libelle || '—',
          pct: Math.round((ec.ecart_normalise || 0) * 100),
        };
      });

      return {
        matricule: ev.matricule,
        nom: ev.agent?.nom || '—',
        prenom: ev.agent?.prenom || '—',
        evaluationId: ev.id,
        annee: ev.annee,
        scoreCouverture: ev.score_couverture || 0,
        ecarts: agentEcarts,
        stats: {
          critical: agentEcarts.filter(e => e.pct <= -50).length,
          moderate: agentEcarts.filter(e => e.pct < 0 && e.pct > -50).length,
          ok: agentEcarts.filter(e => e.pct >= 0).length,
          total: agentEcarts.length
        }
      };
    }).sort((a, b) => a.scoreCouverture - b.scoreCouverture); // Les plus en difficulté d'abord
  }, [evaluations, competences]);

  const filtered = useMemo(() => groupedData.filter(agent => {
    const s = search.toLowerCase();
    const matchSearch = !search ||
      agent.matricule.toLowerCase().includes(s) ||
      agent.nom.toLowerCase().includes(s) ||
      agent.prenom.toLowerCase().includes(s) ||
      agent.ecarts.some(ec => ec.competenceLibelle?.toLowerCase().includes(s));

    if (levelFilter === null) return matchSearch;

    // Filtre par niveau de sévérité globale
    if (levelFilter === 0) return matchSearch && agent.stats.critical === 0 && agent.stats.moderate === 0;
    if (levelFilter === -1) return matchSearch && agent.stats.moderate > 0 && agent.stats.critical === 0;
    if (levelFilter === -50) return matchSearch && agent.stats.critical > 0;

    return matchSearch;
  }), [groupedData, search, levelFilter]);

  const globalStats = useMemo(() => {
    let t = 0, ok = 0, mod = 0, crit = 0;
    groupedData.forEach(a => {
      t += a.stats.total;
      ok += a.stats.ok;
      mod += a.stats.moderate;
      crit += a.stats.critical;
    });
    return { total: t, ok, moderate: mod, critical: crit };
  }, [groupedData]);

  const exportCSV = () => {
    const headers = ['Matricule', 'Année', 'Score Global (%)', 'Gaps Critiques', 'Gaps Modérés'];
    const rows = filtered.map(a => [a.matricule, a.annee, a.scoreCouverture + '%', a.stats.critical, a.stats.moderate]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'synthese_ecarts.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Zap size={22} className="title-icon" /> Analyse des Écarts</h1>
          <p className="page-subtitle">Synthèse par agent et détail des déficits de compétences</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-sm" onClick={exportCSV}><Download size={14} /> Exporter Synthèse</button>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {[
          { label: 'Total observations', value: globalStats.total, color: 'var(--accent)' },
          { label: 'Indicateurs au vert ✓', value: globalStats.ok, color: 'var(--success)' },
          { label: 'Écarts modérés', value: globalStats.moderate, color: 'var(--warning)' },
          { label: 'Alertes critiques', value: globalStats.critical, color: 'var(--danger)' },
        ].map((s, i) => (
          <div key={i} className="card" style={{ padding: '16px 18px', borderLeft: `4px solid ${s.color}` }}>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>{s.label}</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: s.color }}>{lE ? '—' : s.value}</div>
          </div>
        ))}
      </div>

      <div className="filter-bar">
        <div className="search-box" style={{ width: 300 }}>
          <Search size={15} className="search-box-icon" />
          <input className="search-input" placeholder="Rechercher par matricule ou compétence..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {ECART_LEVELS.map(l => (
            <button key={String(l.value)} className={`btn btn-sm ${levelFilter === l.value ? 'btn-primary' : ''}`}
              onClick={() => setLevelFilter(l.value)}>{l.label}</button>
          ))}
        </div>
        <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginLeft: 'auto' }}>
          {filtered.length} agents affichés
        </span>
      </div>

      <div className="card">
        <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
          <table className="table">
            <thead>
              <tr style={{ background: 'var(--bg-slate)', borderBottom: '2px solid var(--border)' }}>
                <th style={{ width: 40 }}></th>
                <th>Agent</th>
                <th style={{ textAlign: 'center' }}>Score de Couverture</th>
                <th style={{ textAlign: 'center' }}>Distribution des Écarts</th>
                <th style={{ textAlign: 'center' }}>Statut Décisionnel</th>
              </tr>
            </thead>
            <tbody>
              {lE || lC ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}><td colSpan={5}><div className="skeleton" style={{ height: 40, width: '100%', borderRadius: 4 }} /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5}>
                  <div className="empty-state">
                    <CheckCircle size={36} style={{ color: 'var(--success)' }} />
                    <div className="empty-state-title">Aucun agent trouvé</div>
                  </div>
                </td></tr>
              ) : filtered.map((agent, i) => (
                <AgentGapRow key={agent.evaluationId} agent={agent} search={search} />
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
            Affichage de {totalItems > 0 ? skip + 1 : 0} à {Math.min(skip + limit, totalItems)} sur {totalItems} évaluations
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Précédent</button>
            <span style={{ fontSize: 13, alignSelf: 'center', padding: '0 8px', fontWeight: 600 }}>Page {page} / {totalPages || 1}</span>
            <button className="btn btn-sm" disabled={page === totalPages || totalPages === 0} onClick={() => setPage(p => p + 1)}>Suivant</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EcartsPage;

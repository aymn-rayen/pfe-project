import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  ClipboardList, Trash2, Calendar, User, BookOpen,
  Search, Inbox, ChevronUp, ChevronDown, Download,
  CheckCircle, Clock, PlayCircle, XCircle
} from 'lucide-react';
import { useConfirm } from '../components/ui/ConfirmModal/useConfirm';
import { useToast } from '../components/ui/Toast/useToast';
import EmptyState from '../components/ui/EmptyState/EmptyState';
import { usePlansDeveloppement, useDeletePlan } from '../hooks/usePlans';

const STATUTS = [
  { id: 'planifié',  label: 'Planifié',          color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)', icon: Clock },
  { id: 'en_cours',  label: 'En cours',           color: '#d97706', bg: 'rgba(217,119,6,0.1)', icon: PlayCircle  },
  { id: 'validé',    label: "Validé par l'Admin", color: '#059669', bg: 'rgba(5,150,105,0.1)', icon: CheckCircle  },
  { id: 'annulé',    label: 'Refusé',             color: '#dc2626', bg: 'rgba(220,38,38,0.1)', icon: XCircle  },
];

const StatutBadge = ({ statut }) => {
  const s = STATUTS.find(x => x.id === statut) || STATUTS[0];
  const Icon = s.icon;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '4px 12px', borderRadius: 20, fontSize: 11.5, fontWeight: 700,
      background: s.bg, color: s.color, border: `1px solid ${s.color}33`
    }}>
      <Icon size={13} />
      {s.label}
    </span>
  );
};

const PlansPage = () => {
  const [search, setSearch]       = useState('');
  const [filterStatut, setFilter] = useState('all');
  const [sortField, setSortField] = useState('created_at');
  const [sortDir, setSortDir]     = useState('desc');

  const { data: plans = [], isLoading } = usePlansDeveloppement();
  const deleteMutation = useDeletePlan();
  const confirm = useConfirm();
  const toast = useToast();

  const sort = (field) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const SortIcon = ({ field }) => {
    if (sortField !== field) return null;
    return sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />;
  };

  const handleDelete = async (id) => {
    if (await confirm({ 
      title: 'Supprimer le plan', 
      message: 'Êtes-vous sûr de vouloir supprimer cette recommandation de formation ?' 
    })) {
      deleteMutation.mutate(id, {
        onSuccess: () => toast.success('Recommandation supprimée avec succès'),
        onError: () => toast.error('Erreur lors de la suppression')
      });
    }
  };

  const filtered = plans
    .filter(p => filterStatut === 'all' || p.statut === filterStatut)
    .filter(p => {
      const q = search.toLowerCase();
      return (p.agent_name || '').toLowerCase().includes(q)
        || (p.matricule || '').includes(q)
        || (p.formation || '').toLowerCase().includes(q)
        || (p.competence_manquante || '').toLowerCase().includes(q);
    })
    .sort((a, b) => {
      let va = a[sortField] ?? '', vb = b[sortField] ?? '';
      if (typeof va === 'string') va = va.toLowerCase(), vb = vb.toLowerCase();
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ?  1 : -1;
      return 0;
    });

  const exportCSV = () => {
    if (filtered.length === 0) return toast.warning('Aucune donnée à exporter');
    const headers = ['Nom Agent', 'Matricule', 'Formation', 'Compétence', 'Date', 'Responsable', 'Statut'];
    const rows = filtered.map(p => [
      p.agent_name || '',
      p.matricule || '',
      p.formation || '',
      p.competence_manquante || '',
      p.date_prevue || '',
      p.responsable || '',
      STATUTS.find(s => s.id === p.statut)?.label || p.statut || ''
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'plans_developpement.csv'; a.click();
    URL.revokeObjectURL(url);
    toast.success('Export réussi');
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title"><ClipboardList size={22} className="title-icon" /> Plans de Développement</h1>
          <p className="page-subtitle">Régistre centralisé des recommandations IA et actions de formation</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={exportCSV} disabled={isLoading || plans.length === 0}>
            <Download size={16} /> Exporter CSV
          </button>
        </div>
      </div>

      {/* ── Tableau ─────────────────────────────────────────── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {/* Barre de recherche + filtre */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', background: 'var(--gray-50)' }}>
          <div className="search-box" style={{ flex: 1, maxWidth: 400 }}>
            <Search size={16} className="search-icon" />
            <input className="form-input" placeholder="Rechercher agent, matricule, formation..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-3)' }}>Statut :</span>
            <select className="form-select" style={{ width: 180 }} value={filterStatut} onChange={e => setFilter(e.target.value)}>
              <option value="all">Tous les statuts</option>
              {STATUTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <div style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--text-3)', fontWeight: 600 }}>
            {filtered.length} ligne(s) affichée(s)
          </div>
        </div>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => sort('agent_name')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Nom Agent <SortIcon field="agent_name" /></div>
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none', width: 120 }} onClick={() => sort('matricule')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Matricule <SortIcon field="matricule" /></div>
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => sort('formation')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Formation <SortIcon field="formation" /></div>
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => sort('competence_manquante')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Compétence <SortIcon field="competence_manquante" /></div>
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none', width: 140 }} onClick={() => sort('date_prevue')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Échéance <SortIcon field="date_prevue" /></div>
                </th>
                <th style={{ width: 160 }}>Responsable</th>
                <th style={{ cursor: 'pointer', userSelect: 'none', width: 160 }} onClick={() => sort('statut')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Statut <SortIcon field="statut" /></div>
                </th>
                <th style={{ textAlign: 'center', width: 60 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array(6).fill(0).map((_, i) => (
                  <tr key={i}>
                    {Array(8).fill(0).map((_, j) => (
                      <td key={j}><div className="skeleton" style={{ height: 18, borderRadius: 4 }} /></td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: '80px 0' }}>
                    <EmptyState 
                      icon={Inbox} 
                      title={search || filterStatut !== 'all' ? "Aucun résultat trouvé" : "Aucun plan de développement"} 
                      description={search || filterStatut !== 'all' ? "Ajustez vos filtres de recherche" : "Les recommandations apparaîtront ici après validation IA."}
                    />
                  </td>
                </tr>
              ) : filtered.map(plan => (
                <tr key={plan.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div className="avatar avatar-sm" style={{ background: 'var(--gray-900)', color: 'white', fontWeight: 800 }}>
                        {(plan.agent_name || '?')[0]}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-1)' }}>{plan.agent_name || 'Agent Inconnu'}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Recommandation IA</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontSize: 12, background: 'var(--gray-100)', padding: '3px 8px', borderRadius: 6, border: '1px solid var(--border)', color: 'var(--text-2)', fontWeight: 600 }}>
                      {plan.matricule}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13, color: 'var(--text-1)' }}>
                      <BookOpen size={14} color="var(--accent)" />
                      {plan.formation}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: 12, color: 'var(--text-2)', fontWeight: 500 }}>
                      {plan.competence_manquante || '—'}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-2)', fontWeight: 500 }}>
                      <Calendar size={13} className="text-muted" />
                      {plan.date_prevue || 'À définir'}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-2)' }}>
                      <User size={13} className="text-muted" />
                      {plan.responsable || 'Non assigné'}
                    </div>
                  </td>
                  <td><StatutBadge statut={plan.statut} /></td>
                  <td style={{ textAlign: 'center' }}>
                    <button 
                      className="btn btn-ghost btn-icon btn-sm" 
                      style={{ color: 'var(--danger)', borderRadius: '50%' }} 
                      onClick={() => handleDelete(plan.id)}
                      title="Supprimer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
};

export default PlansPage;

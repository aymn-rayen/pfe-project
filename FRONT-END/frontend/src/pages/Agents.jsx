import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Users, Search, Eye } from 'lucide-react';
import { useAgents } from '../hooks/useAgents';
import { useToast } from '../components/ui/Toast/useToast';
import { SkeletonTableRow } from '../components/ui/Skeleton/Skeleton';
import EmptyState from '../components/ui/EmptyState/EmptyState';

const fadeUp = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };

const getInitials = (nom = '', prenom = '') =>
  `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase() || '??';

const avatarColors = [
  '#1E3A5F','#0EA5E9','#10B981','#F59E0B','#6366F1','#EC4899','#14B8A6','#8B5CF6'
];
const getColor = (str = '') => avatarColors[str.charCodeAt(0) % avatarColors.length];

const Agents = () => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: agents = [], isLoading, error } = useAgents(search);
  const navigate = useNavigate();
  const { toast } = useToast();

  const resetFilters = () => { setSearch(''); setPage(1); };

  const filtered = useMemo(() =>
    agents.filter(a =>
      !search ||
      a.nom?.toLowerCase().includes(search.toLowerCase()) ||
      a.prenom?.toLowerCase().includes(search.toLowerCase()) ||
      a.matricule?.includes(search) ||
      a.libelleemploi?.toLowerCase().includes(search.toLowerCase())
    ), [agents, search]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title"><Users size={22} className="title-icon" /> Agents NOVA-RH</h1>
          <p className="page-subtitle">Annuaire complet des agents de Sonelgaz</p>
        </div>
        <div className="page-actions">
          <span className="badge badge-blue">{filtered.length} agents</span>
        </div>
      </div>

      {/* Filter bar */}
      <div className="filter-bar">
        <div className="search-box" style={{ width: 280 }}>
          <Search size={15} className="search-box-icon" />
          <input
            className="search-input"
            placeholder="Nom, prénom ou matricule…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Agent</th>
                <th>Matricule</th>
                <th>Emploi</th>
                <th>Classement</th>
                <th>Sexe</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array(8).fill(0).map((_, i) => <SkeletonTableRow key={i} columns={6} />)
              ) : error ? (
                <tr><td colSpan={6}>
                  <EmptyState icon={Users} title="Erreur de connexion" description="Vérifiez que le backend est bien lancé sur http://127.0.0.1:8000" />
                </td></tr>
              ) : paginated.length === 0 ? (
                <tr><td colSpan={6}>
                  <EmptyState
                    icon={Users}
                    title="Aucun agent trouvé"
                    description="Aucun collaborateur ne correspond à vos filtres."
                    actionLabel="Réinitialiser les filtres"
                    onAction={resetFilters}
                  />
                </td></tr>
              ) : paginated.map((agent, i) => (
                <motion.tr key={agent.matricule}
                  variants={fadeUp}
                  initial="hidden" animate="show"
                  transition={{ delay: i * 0.02 }}
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/agents/${agent.matricule}`)}
                >
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="avatar" style={{
                        width: 34, height: 34, fontSize: 12,
                        background: `linear-gradient(135deg, ${getColor(agent.matricule)}, ${getColor(agent.nom || '')})`
                      }}>
                        {getInitials(agent.nom, agent.prenom)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {agent.prenom} {agent.nom}
                        </div>
                        {agent.date_recrutement && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            Recruté le {new Date(agent.date_recrutement).toLocaleDateString('fr-FR')}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-slate" style={{ fontFamily: 'monospace', fontSize: 12 }}>
                      {agent.matricule}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', maxWidth: 200, display:'block', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {agent.libelleemploi || agent.emploi || '—'}
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-primary">{agent.classementpersonnel || '—'}</span>
                  </td>
                  <td>
                    <span className={`badge ${agent.sexe === 'F' ? 'badge-purple' : 'badge-blue'}`}>
                      {agent.sexe === 'F' ? 'Femme' : agent.sexe === 'M' ? 'Homme' : '—'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-ghost btn-icon btn-sm"
                      onClick={e => { e.stopPropagation(); navigate(`/agents/${agent.matricule}`); }}>
                      <Eye size={15} />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Simplifiée */}
        {totalPages > 1 && (
          <div className="card-footer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Page {page} / {totalPages} — {filtered.length} agents
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Précédent</button>
              <div style={{ display: 'flex', gap: 4 }}>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const p = Math.max(1, Math.min(totalPages - 4, page - 2)) + i;
                  if (p < 1 || p > totalPages) return null;
                  return (
                    <button key={p} className={`btn btn-sm ${p === page ? 'btn-primary' : ''}`} onClick={() => setPage(p)}>{p}</button>
                  );
                })}
              </div>
              <button className="btn btn-sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Suivant</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


export default Agents;

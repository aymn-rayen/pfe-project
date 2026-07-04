import React, { useState, useEffect } from 'react';
import { Briefcase, Search, Plus, Users, CheckCircle2, XCircle, Clock, ShieldCheck } from 'lucide-react';
import { usePostesGpec, usePostesVacants, usePublishPosteVacant, useUpdatePosteStatut } from '../hooks/usePostes';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
// import JobRequirementsModal from '../components/JobRequirementsModal'; 

const Postes = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { can } = useAuth();
  const [activeTab, setActiveTab] = useState('referentiel');
  const [search, setSearch] = useState('');

  // S'assurer que l'onglet correspond à la route choisie dans le Sidebar
  useEffect(() => {
    if (location.pathname === '/postes-vacants') {
      setActiveTab('vacants');
    } else {
      setActiveTab('referentiel');
    }
  }, [location.pathname]);

  const [debounced, setDebounced] = useState('');
  const [message, setMessage] = useState(null);
  // const [selectedPoste, setSelectedPoste] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const [page, setPage] = useState(1);
  const limit = 20;
  const skip = (page - 1) * limit;

  useEffect(() => {
    setPage(1); // Reset page on search
  }, [debounced]);

  const { data: vacants = [], isLoading: lV } = usePostesVacants();
  const { data: emploisData, isLoading: lE } = usePostesGpec(debounced, skip, limit);
  const emplois = emploisData?.items || [];
  const totalEmplois = emploisData?.total || 0;
  const totalPages = Math.ceil(totalEmplois / limit);
  const publishMutation = usePublishPosteVacant();
  const updateStatutMutation = useUpdatePosteStatut();

  const handleClosePoste = async (item) => {
    const ok = window.confirm(`Voulez-vous retirer le poste "${item.libellelongemplois || item.libellecourtemplois}" de la bourse interne ?`);
    if (!ok) return;

    try {
      await updateStatutMutation.mutateAsync({ id: item.id, statut: 'CLOTURE', est_actif: false });
      setMessage({ type: 'success', text: "Le poste a été retiré de la bourse interne." });
    } catch (e) {
      console.error(e);
      setMessage({ type: 'error', text: "Erreur lors de la fermeture du poste." });
    }
  };

  const handlePublish = async (item) => {
    const ok = window.confirm(`Voulez-vous publier l'emploi "${item.libellecourtemplois || item.libellelongemplois}" sur la bourse interne ?`);
    if (!ok) return;

    try {
      await publishMutation.mutateAsync({
        codeemplois: item.codeemplois,
        date_publication: new Date().toISOString().split('T')[0],
        est_actif: true,
        statut: 'OUVERT'
      });
      setMessage({ type: 'success', text: "Le poste a été publié avec succès !" });
      setActiveTab('vacants');
    } catch (e) {
      console.error(e);
      setMessage({ type: 'error', text: "Erreur lors de la publication. Vérifiez la console." });
    }
  };

  const filteredVacants = vacants.filter(p => 
    !debounced || 
    p.codeemplois?.toLowerCase().includes(debounced.toLowerCase()) ||
    p.libellelongemplois?.toLowerCase().includes(debounced.toLowerCase())
  );

  return (
    <div style={{ padding: '20px' }}>
      <div className="page-header" style={{ marginBottom: '24px' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '24px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Briefcase size={22} className="title-icon" color="var(--primary)" /> 
            {activeTab === 'vacants' ? 'Bourse de Recrutement Interne' : 'Référentiel des Emplois NOVA-RH'}
          </h1>
          <p className="page-subtitle" style={{ color: 'var(--text-3)', fontSize: '14px', marginTop: '4px' }}>
            {activeTab === 'vacants' 
              ? 'Consultez et gérez les postes ouverts à la mobilité interne' 
              : 'Consultez la liste exhaustive des emplois et leurs compétences associées'}
          </p>
        </div>
      </div>

      {/* Messages */}
      {message && (
        <div style={{ 
          padding: '12px 16px', borderRadius: '8px', marginBottom: '20px',
          background: message.type === 'success' ? '#ECFDF5' : '#FEF2F2',
          color: message.type === 'success' ? '#065F46' : '#991B1B',
          border: `1px solid ${message.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
          display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600'
        }}>
          {message.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          {message.text}
        </div>
      )}

      {/* Onglets simples */}
      <div style={{ display: 'flex', gap: '5px', marginBottom: '20px', borderBottom: '1px solid var(--border)' }}>
        <button 
          onClick={() => setActiveTab('referentiel')}
          style={{
            padding: '10px 20px', cursor: 'pointer', border: 'none', background: 'none',
            borderBottom: activeTab === 'referentiel' ? '2px solid var(--primary)' : '2px solid transparent',
            color: activeTab === 'referentiel' ? 'var(--primary)' : 'var(--text-3)',
            fontWeight: '700', fontSize: '14px'
          }}
        >
          Référentiel NOVA-RH
        </button>
        <button 
          onClick={() => setActiveTab('vacants')}
          style={{
            padding: '10px 20px', cursor: 'pointer', border: 'none', background: 'none',
            borderBottom: activeTab === 'vacants' ? '2px solid var(--primary)' : '2px solid transparent',
            color: activeTab === 'vacants' ? 'var(--primary)' : 'var(--text-3)',
            fontWeight: '700', fontSize: '14px'
          }}
        >
          Bourse Interne ({vacants.length})
        </button>
      </div>

      {/* Barre de recherche */}
      <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', background: '#fff', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', maxWidth: '400px' }}>
        <Search size={18} color="var(--text-3)" />
        <input 
          style={{ border: 'none', outline: 'none', width: '100%', fontSize: '14px' }}
          placeholder="Rechercher..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Tableaux */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="table-container">
          <table className="table">
            <thead style={{ background: 'var(--gray-50)' }}>
              {activeTab === 'vacants' ? (
                <tr>
                  <th>Code</th>
                  <th>Intitulé</th>
                  <th>Statut</th>
                  <th>Date Pub.</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              ) : (
                <tr>
                  <th>Code</th>
                  <th>Intitulé NOVA-RH</th>
                  <th>Type</th>
                  <th>Compétences</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              )}
            </thead>
            <tbody>
              {activeTab === 'vacants' ? (
                lV ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>Chargement...</td></tr>
                ) : filteredVacants.length === 0 ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-3)' }}>Aucun poste vacant.</td></tr>
                ) : filteredVacants.map(item => (
                  <tr key={item.id}>
                    <td><span className="badge badge-slate">{item.codeemplois}</span></td>
                    <td style={{ fontWeight: '600' }}>{item.libellelongemplois || item.libellecourtemplois}</td>
                    <td>
                      <span 
                        className="badge" 
                        style={{ 
                          background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0',
                          cursor: can('postes', 'write') ? 'pointer' : 'default'
                        }}
                        title={can('postes', 'write') ? 'Cliquez pour fermer le poste' : ''}
                        onClick={() => can('postes', 'write') && handleClosePoste(item)}
                      >
                        {item.statut || 'OUVERT'}
                      </span>
                    </td>
                    <td style={{ fontSize: '13px', color: 'var(--text-3)' }}>{item.date_publication}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                        <button 
                          className="btn btn-sm btn-outline"
                          onClick={() => navigate(`/postes/${item.codeemplois}`)}
                        >
                          Profil
                        </button>
                        {can('matching', 'read') && (
                          <button 
                            className="btn btn-sm btn-primary"
                            onClick={() => navigate('/matching', { state: { poste: item } })}
                          >
                            <Users size={14} /> Matching
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                lE ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>Chargement...</td></tr>
                ) : emplois.length === 0 ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-3)' }}>Aucun emploi trouvé.</td></tr>
                ) : emplois.map(item => (
                  <tr key={item.codeemplois}>
                    <td><span className="badge badge-slate">{item.codeemplois}</span></td>
                    <td style={{ fontWeight: '600' }}>{item.libellecourtemplois || item.libellelongemplois}</td>
                    <td>
                      <span className={`badge ${item.chef_dep_div ? 'badge-purple' : 'badge-slate'}`}>
                        {item.chef_dep_div ? 'Cadre' : 'Standard'}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-slate" style={{ opacity: item.nb_competences_requises > 0 ? 1 : 0.5 }}>
                        {item.nb_competences_requises} skills
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                        <button 
                          className="btn btn-sm btn-outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/postes/${item.codeemplois}`);
                          }}
                        >
                          Profil
                        </button>
                        {vacants.some(v => v.codeemplois === item.codeemplois) ? (
                          can('matching', 'read') && (
                            <button 
                              className="btn btn-sm btn-primary"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate('/matching', { state: { poste: item } });
                              }}
                            >
                              <Users size={14} /> Matching
                            </button>
                          )
                        ) : (
                          can('postes', 'write') && (
                            <button 
                              className="btn btn-sm btn-outline"
                              disabled={publishMutation.isPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePublish(item);
                              }}
                            >
                              {publishMutation.isPending ? '...' : <><Plus size={14} /> Publier</>}
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>
        
        {activeTab === 'referentiel' && totalEmplois > 0 && (
          <div style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
              Affichage de {skip + 1} à {Math.min(skip + limit, totalEmplois)} sur {totalEmplois} emplois
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Précédent</button>
              <span style={{ fontSize: 13, alignSelf: 'center', padding: '0 8px', fontWeight: 600 }}>Page {page} / {totalPages || 1}</span>
              <button className="btn btn-sm" disabled={page === totalPages || totalPages === 0} onClick={() => setPage(p => p + 1)}>Suivant</button>
            </div>
          </div>
        )}
      </div>

      {/* Modal removed - now using dedicated page /postes-competences */}
    </div>
  );
};

export default Postes;

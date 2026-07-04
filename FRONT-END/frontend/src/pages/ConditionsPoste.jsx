import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Plus, Trash2, Settings, FileText, ChevronLeft, Save, AlertCircle, Search, Edit3 } from 'lucide-react';
import { useConditionsPoste, useCreateConditionPoste, useUpdateConditionPoste, useDeleteConditionPoste, useEmplois, useDiplomes, useRefSanctions } from '../hooks/usePostes';

const ConditionsPoste = () => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    libelleposte: '',
    code_poste: '',
    temp_ST_Poste: '',
    anciennete: '',
    age_max: '',
    ecartClassement: '',
    Exercice_responsabilite: '',
    classementsText: '',
    sanctions: [{ event_id: '', duree: '' }]
  });

  const [selectedPosts, setSelectedPosts] = useState([]);

  const [searchEmploi, setSearchEmploi] = useState('');
  const [filterQuery, setFilterQuery] = useState(''); // Nouvelle barre de recherche pour la liste
  const [selectedDiplomes, setSelectedDiplomes] = useState([]);
  
  const [page, setPage] = useState(1);
  const limit = 20;
  const skip = (page - 1) * limit;

  const { data: conditionsData, isLoading } = useConditionsPoste(skip, limit);
  const conditions = Array.isArray(conditionsData?.items) ? conditionsData.items : [];
  const totalConditions = conditionsData?.total || 0;
  const totalPages = Math.ceil(totalConditions / limit);
  
  const { data: dbDiplomesData } = useDiplomes();
  const dbDiplomes = Array.isArray(dbDiplomesData) ? dbDiplomesData : [];
  
  const { data: dbSanctionsData } = useRefSanctions();
  const dbSanctions = Array.isArray(dbSanctionsData) ? dbSanctionsData : [];
  
  const { data: searchData, isLoading: searchingEmplois } = useEmplois(searchEmploi);
  const emploisRecherche = Array.isArray(searchData?.items) ? searchData.items : [];
  
  const { data: emploisData } = useEmplois('');
  const emplois = Array.isArray(emploisData?.items) ? emploisData.items : [];
  
  const createConditionMutation = useCreateConditionPoste();
  const updateConditionMutation = useUpdateConditionPoste();
  const deleteConditionMutation = useDeleteConditionPoste();

  const handleSelectPosteDefault = (e) => {
    const code = e.target.value;
    if (!code) return;
    const emploi = emplois.find(emp => emp.codeemplois === code);
    if (emploi && !selectedPosts.find(p => p.code === code)) {
      setSelectedPosts(prev => [...prev, { 
        code, 
        libelle: emploi.libellecourtemplois || emploi.libellelongemplois || '' 
      }]);
    }
  };

  const handleSelectEmploiSearch = (emploi) => {
    if (emploi && !selectedPosts.find(p => p.code === emploi.codeemplois)) {
      setSelectedPosts(prev => [...prev, { 
        code: emploi.codeemplois, 
        libelle: emploi.libellecourtemplois || emploi.libellelongemplois || '' 
      }]);
    }
    setSearchEmploi('');
  };

  const removeSelectedPost = (code) => {
    setSelectedPosts(prev => prev.filter(p => p.code !== code));
  };

  const handleEdit = (cond) => {
    if (!cond) return;
    setEditingId(cond.id);
    
    // Extraction des sanctions existantes
    const sanctions = [
      ...(Array.isArray(cond.sanctions_list) ? cond.sanctions_list : []),
      ...(Array.isArray(cond.impact_fin) ? cond.impact_fin : [])
    ].map(s => ({
      event_id: s?.event_id || '',
      duree: s?.duree || ''
    }));
    
    if (sanctions.length === 0) sanctions.push({ event_id: '', duree: '' });

    setFormData({
      libelleposte: cond.libelleposte || '',
      code_poste: cond.code_poste || '',
      temp_ST_Poste: cond.temp_ST_Poste || '',
      anciennete: cond.anciennete || '',
      age_max: cond.age_max || '',
      ecartClassement: cond.ecartClassement || '',
      Exercice_responsabilite: cond.Exercice_responsabilite || '',
      classementsText: Array.isArray(cond.classements) ? cond.classements.join(', ') : '',
      sanctions: sanctions
    });
    
    setSelectedPosts([{ code: cond.code_poste, libelle: cond.libelleposte }]);
    setSelectedDiplomes(Array.isArray(cond.diplomes) ? cond.diplomes : []);
    setIsAdding(true);
  };

  const addSanctionRow = () => {
    setFormData(prev => ({
      ...prev,
      sanctions: [...prev.sanctions, { event_id: '', duree: '' }]
    }));
  };

  const updateSanctionRow = (index, field, value) => {
    const newSanctions = [...formData.sanctions];
    if (newSanctions[index]) {
      newSanctions[index][field] = value;
      setFormData(prev => ({ ...prev, sanctions: newSanctions }));
    }
  };

  const removeSanctionRow = (index) => {
    if (formData.sanctions.length > 1) {
      setFormData(prev => ({
        ...prev,
        sanctions: prev.sanctions.filter((_, i) => i !== index)
      }));
    } else {
      setFormData(prev => ({ ...prev, sanctions: [{ event_id: '', duree: '' }] }));
    }
  };

  const handleSave = async () => {
    if (selectedPosts.length === 0) {
      alert("Veuillez sélectionner au moins un poste.");
      return;
    }

    const basePayload = {
      temp_ST_Poste: formData.temp_ST_Poste ? parseInt(formData.temp_ST_Poste) : null,
      anciennete: formData.anciennete ? parseInt(formData.anciennete) : null,
      age_max: formData.age_max ? parseInt(formData.age_max) : null,
      ecartClassement: formData.ecartClassement ? parseInt(formData.ecartClassement) : null,
      Exercice_responsabilite: formData.Exercice_responsabilite || null,
      classements: formData.classementsText.split(',').map(s => s.trim()).filter(s => s),
      diplomes: selectedDiplomes,
      events_demandes: formData.sanctions.filter(s => s.event_id && s.duree)
    };

    try {
      if (editingId) {
        // En mode édition, on ne modifie qu'un seul poste
        const payload = { 
          ...basePayload, 
          code_poste: selectedPosts[0].code, 
          libelleposte: selectedPosts[0].libelle 
        };
        await updateConditionMutation.mutateAsync({ id: editingId, data: payload });
      } else {
        // En mode création, on peut créer pour plusieurs postes
        for (const post of selectedPosts) {
          const payload = { 
            ...basePayload, 
            code_poste: post.code, 
            libelleposte: post.libelle 
          };
          await createConditionMutation.mutateAsync(payload);
        }
      }
      
      setIsAdding(false);
      setEditingId(null);
      resetForm();
    } catch (e) {
      alert("Erreur lors de la sauvegarde: " + (e.response?.data?.detail || e.message));
    }
  };

  const resetForm = () => {
    setFormData({
      libelleposte: '', code_poste: '', temp_ST_Poste: '', anciennete: '', age_max: '',
      ecartClassement: '', Exercice_responsabilite: '', classementsText: '',
      sanctions: [{ event_id: '', duree: '' }]
    });
    setSelectedPosts([]);
    setSelectedDiplomes([]);
    setSearchEmploi('');
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    resetForm();
  };

  const handleDelete = async (id) => {
    if (window.confirm("Voulez-vous vraiment supprimer cette condition de poste ?")) {
      try {
        await deleteConditionMutation.mutateAsync(id);
      } catch (e) {
        alert("Erreur lors de la suppression.");
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ShieldCheck size={22} className="title-icon" /> Conditions d'Éligibilité</h1>
          <p className="page-subtitle">Gérez les prérequis réglementaires et conditions d'accès aux postes</p>
        </div>
        {!isAdding && (
          <button className="btn btn-primary" onClick={() => { setEditingId(null); setIsAdding(true); }}>
            <Plus size={16} /> Nouvelle Condition
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {isAdding ? (
          <motion.div key="form" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <div className="card">
              <div className="card-header">
                <span className="card-title">{editingId ? 'Modifier la Condition' : 'Créer une Condition de Poste'}</span>
              </div>
              <div className="card-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                  <div className="form-group">
                    <label className="form-label">Poste Cible (Code et Libellé)</label>

                    <div className="search-box" style={{ width: '100%', marginBottom: 8, position: 'relative' }}>
                      <Search size={16} className="search-icon" />
                      <input 
                        type="text" 
                        className="search-input" 
                        placeholder="Rechercher par Code ou Nom..." 
                        value={searchEmploi}
                        onChange={(e) => setSearchEmploi(e.target.value)}
                      />
                      {searchEmploi && (
                        <button style={{ position:'absolute', right:12, background:'none', border:'none', cursor:'pointer' }} onClick={() => setSearchEmploi('')}>
                          <ShieldCheck size={16} color="var(--text-3)" />
                        </button>
                      )}

                      {/* Dropdown de recherche */}
                      {searchEmploi.length > 1 && (
                        <motion.div 
                          initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                          style={{ 
                            position: 'absolute', top: 40, left: 0, right: 0, zIndex: 100,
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
                                onClick={() => handleSelectEmploiSearch(emploi)} 
                                style={{ 
                                  padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)',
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

                    <select className="form-select" value="" onChange={handleSelectPosteDefault}>
                      <option value="">-- Ajouter un poste cible --</option>
                      {emplois.map(e => (
                        <option key={e.codeemplois} value={e.codeemplois}>[{e.codeemplois}] {e.libellecourtemplois || e.libellelongemplois}</option>
                      ))}
                    </select>

                    {selectedPosts.length > 0 && (
                      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 }}>Postes Sélectionnés ({selectedPosts.length})</div>
                        {selectedPosts.map((p, idx) => {
                          if (!p) return null;
                          return (
                            <div key={p.code || idx} style={{ 
                              display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                              padding: '8px 12px', background: 'var(--info-bg)', border: '1px solid var(--info-border)', borderRadius: 'var(--r-md)' 
                            }}>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-1)' }}>{p.libelle || 'Poste inconnu'}</div>
                                <div style={{ fontSize: 11, color: 'var(--info)' }}>Code: {p.code || 'N/A'}</div>
                              </div>
                              {!editingId && (
                                <button className="btn btn-ghost btn-icon btn-xs" onClick={() => removeSelectedPost(p.code)} style={{ color: 'var(--danger)' }}>
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Âge Maximum Autorisé</label>
                    <input type="number" className="form-input" value={formData.age_max} onChange={e => setFormData({...formData, age_max: e.target.value})} placeholder="Ex: 55" />
                  </div>



                  <div className="form-group">
                    <label className="form-label">Ancienneté Minimale (Années)</label>
                    <input type="number" className="form-input" value={formData.anciennete} onChange={e => setFormData({...formData, anciennete: e.target.value})} placeholder="Ex: 3" />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Stationnement sur Poste (Mois/Années)</label>
                    <input type="number" className="form-input" value={formData.temp_ST_Poste} onChange={e => setFormData({...formData, temp_ST_Poste: e.target.value})} placeholder="Ex: 2" />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Classements Autorisés (séparés par virgule)</label>
                    <input type="text" className="form-input" value={formData.classementsText} onChange={e => setFormData({...formData, classementsText: e.target.value})} placeholder="Ex: 15, 16, 17" />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Écart Classement Autorisé</label>
                    <input type="number" className="form-input" value={formData.ecartClassement} onChange={e => setFormData({...formData, ecartClassement: e.target.value})} placeholder="Ex: 2" />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label className="form-label">Exercice / Responsabilité (Optionnel)</label>
                    <input type="text" className="form-input" value={formData.Exercice_responsabilite} onChange={e => setFormData({...formData, Exercice_responsabilite: e.target.value})} placeholder="Ex: Directeur Agence / Chef District (3 ans min)..." />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label className="form-label">Diplômes Demandés (Sélection Multiple)</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, padding: 16, background: 'var(--gray-50)', borderRadius: 'var(--r-md)', border: '1px solid var(--border)', maxHeight: 200, overflowY: 'auto' }}>
                      {dbDiplomes.map(d => {
                        if (!d) return null;
                        return (
                          <label key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                            <input 
                              type="checkbox" 
                              checked={Array.isArray(selectedDiplomes) && selectedDiplomes.includes(d.libelle)}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedDiplomes(prev => [...prev, d.libelle]);
                                else setSelectedDiplomes(prev => prev.filter(x => x !== d.libelle));
                              }}
                            />
                            {d.libelle || 'Inconnu'}
                          </label>
                        );
                      })}
                      {dbDiplomes.length === 0 && <span style={{ color: 'var(--text-3)', fontSize: 12 }}>Aucun diplôme en base.</span>}
                    </div>
                  </div>
                  
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <label className="form-label" style={{ marginBottom: 0 }}>
                        <AlertCircle size={14} style={{ display: 'inline', marginBottom: -2 }} /> Sanctions Bloquantes / Motifs de Fin
                      </label>
                      <button className="btn btn-ghost btn-sm" onClick={addSanctionRow} style={{ height: 28, padding: '0 8px' }}>
                        <Plus size={14} /> Ajouter
                      </button>
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {formData.sanctions.map((sanc, index) => (
                        <div key={index} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                          <select 
                            className="form-select" 
                            value={sanc.event_id} 
                            onChange={e => updateSanctionRow(index, 'event_id', e.target.value)} 
                            style={{ flex: 2 }}
                          >
                            <option value="">-- Sélectionner une sanction --</option>
                            {dbSanctions.map(s => {
                              if (!s) return null;
                              return (
                                <option key={s.code_event} value={s.code_event}>
                                  [{s.code_event || '?'}] {s.libelle_event || 'Inconnu'} {s.codefameventcar === 'Y' ? '(Impact fin)' : ''}
                                </option>
                              );
                            })}
                          </select>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={sanc.duree} 
                            onChange={e => updateSanctionRow(index, 'duree', e.target.value)} 
                            placeholder="Duree (ex: 2 ans)" 
                            style={{ flex: 1 }} 
                          />
                          <button 
                            className="btn btn-ghost btn-icon btn-sm" 
                            onClick={() => removeSanctionRow(index)}
                            style={{ color: 'var(--danger)', flexShrink: 0 }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="divider" style={{ margin: '24px 0' }} />

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                  <button className="btn btn-outline" onClick={handleCancel}>
                    <ChevronLeft size={16} /> Retour
                  </button>
                  <button 
                    className="btn btn-primary" 
                    onClick={handleSave} 
                    disabled={selectedPosts.length === 0 || createConditionMutation.isPending || updateConditionMutation.isPending}
                  >
                    {(createConditionMutation.isPending || updateConditionMutation.isPending) ? "Sauvegarde..." : <><Save size={16} /> {editingId ? 'Mettre à jour' : 'Enregistrer la Condition'}</>}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="card-title"><FileText size={16} /> Grille des Prérequis Administratifs</span>
              
              <div className="search-box" style={{ width: 300 }}>
                <Search size={14} className="search-icon" />
                <input 
                  type="text" 
                  className="search-input" 
                  placeholder="Filtrer par poste ou code..." 
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  style={{ height: 32, fontSize: 13 }}
                />
              </div>
            </div>
            <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Poste Cible</th>
                    <th>Ancienneté Min.</th>
                    <th>Âge Max.</th>
                    <th>Classements</th>
                    <th>Écart</th>
                    <th>Exercice</th>
                    <th>Diplôme(s)</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: '24px' }}>Chargement...</td></tr>
                  ) : conditions.length > 0 ? (
                    conditions
                      .filter(c => {
                        if (!c) return false;
                        const q = (filterQuery || "").toLowerCase();
                        return (c.libelleposte || "").toLowerCase().includes(q) || 
                               (c.code_poste || "").toLowerCase().includes(q);
                      })
                      .map((cond, idx) => {
                        if (!cond) return null;
                        return (
                          <tr key={cond.id || `cond-${idx}`}>
                            <td>
                              <div style={{ fontWeight: 600, color: 'var(--text-1)' }}>{cond.libelleposte || `Poste ${cond.code_poste || '?'}`}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Code: {cond.code_poste || 'N/A'}</div>
                            </td>
                            <td>{cond.anciennete ? <span className="badge badge-slate">{cond.anciennete} ans</span> : '—'}</td>
                            <td>{cond.age_max ? <span className="badge badge-slate">{cond.age_max} ans</span> : '—'}</td>
                            <td>
                              {Array.isArray(cond.classements) && cond.classements.length > 0 ? (
                                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                  {cond.classements.map((c, i) => {
                                    if (c === null || c === undefined) return null;
                                    let displayVal = "";
                                    if (typeof c === 'object') {
                                      displayVal = String(c.classement || JSON.stringify(c));
                                    } else {
                                      displayVal = String(c);
                                    }
                                    return <span key={i} className="badge badge-primary">{displayVal}</span>;
                                  })}
                                </div>
                              ) : 'Tous'}
                            </td>
                            <td>{cond.ecartClassement ? <span className="badge badge-slate">± {cond.ecartClassement}</span> : '—'}</td>
                            <td style={{ fontSize: 11, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={cond.Exercice_responsabilite}>
                              {cond.Exercice_responsabilite || '—'}
                            </td>
                            <td>
                               {Array.isArray(cond.diplomes) && cond.diplomes.length > 0 ? (
                                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                  {cond.diplomes.map((d, i) => {
                                    if (d === null || d === undefined) return null;
                                    let displayVal = "";
                                    if (typeof d === 'object') {
                                      displayVal = String(d.libelle || d.diplome?.libelle || JSON.stringify(d));
                                    } else {
                                      displayVal = String(d);
                                    }
                                    return <span key={i} className="badge badge-secondary" title={displayVal}>{displayVal}</span>;
                                  })}
                                </div>
                              ) : '—'}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                <button 
                                  className="btn btn-ghost btn-icon" 
                                  style={{ color: 'var(--primary)', width: 36, height: 36 }}
                                  onClick={() => handleEdit(cond)}
                                  title="Modifier"
                                >
                                  <Edit3 size={18} />
                                </button>
                                <button 
                                  className="btn btn-ghost btn-icon" 
                                  style={{ color: 'var(--danger)', width: 36, height: 36 }}
                                  onClick={() => handleDelete(cond.id)}
                                  title="Supprimer"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                  ) : (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-3)' }}>Aucune condition configurée.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {totalConditions > 0 && (
              <div style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
                  Affichage de {skip + 1} à {Math.min(skip + limit, totalConditions)} sur {totalConditions} conditions
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Précédent</button>
                  <span style={{ fontSize: 13, alignSelf: 'center', padding: '0 8px', fontWeight: 600 }}>Page {page} / {totalPages || 1}</span>
                  <button className="btn btn-sm" disabled={page === totalPages || totalPages === 0} onClick={() => setPage(p => p + 1)}>Suivant</button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ConditionsPoste;

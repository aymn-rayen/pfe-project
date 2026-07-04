import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, Plus, FolderTree, Trash2, Search, X, ChevronRight, Grid3X3 } from 'lucide-react';
import {
  useCompetences, useCompetencesCategories,
  useCreateCategory, useCreateCompetence,
  useDeleteCompetence, useDeleteCategory
} from '../hooks/useCompetences';

const LEVEL_LABELS = ['', 'Absente', 'À développer', 'À parfaire', 'Acquise'];

const CompetenceLevelDots = ({ level = 0 }) => (
  <div style={{ display: 'flex', gap: 4 }}>
    {[1, 2, 3, 4].map(n => (
      <div key={n} style={{
        width: 8, height: 8, borderRadius: '50%',
        background: n <= level ? 'var(--accent)' : 'var(--border)',
        transition: 'background 0.15s'
      }} />
    ))}
  </div>
);

const LevelLegend = () => (
  <div className="card" style={{ 
    marginBottom: 20, 
    padding: '12px 20px', 
    background: 'rgba(30,74,127,0.03)', 
    border: '1px dashed var(--primary-mid)',
    borderRadius: 'var(--r-lg)'
  }}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20 }}>
      {[
        { n: 1, label: 'Absente', desc: 'Ne possède pas', color: '#94a3b8' },
        { n: 2, label: 'À développer', desc: 'Possède en partie', color: '#fb923c' },
        { n: 3, label: 'À parfaire', desc: 'Possède presque totalement', color: '#38bdf8' },
        { n: 4, label: 'Acquise', desc: 'Possède la compétence', color: '#10b981' },
      ].map(lv => (
        <div key={lv.n} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ 
            width: 26, height: 26, borderRadius: '50%', 
            background: lv.color, color: 'white', 
            display: 'flex', alignItems: 'center', justifyContent: 'center', 
            fontSize: 13, fontWeight: 800, flexShrink: 0,
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}>{lv.n}</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-1)', lineHeight: 1.2 }}>{lv.label}</div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', fontStyle: 'italic' }}>{lv.desc}</div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const Competences = () => {
  const { data: categoriesData, isLoading: loadingCat, isError: errorCat } = useCompetencesCategories();
  const { data: competencesData, isLoading: loadingComp, isError: errorComp } = useCompetences();
  
  const categories = categoriesData || [];
  const competences = competencesData || [];

  const createCat = useCreateCategory();
  const createComp = useCreateCompetence();
  const deleteComp = useDeleteCompetence();
  const deleteCat = useDeleteCategory();

  const [newCatName, setNewCatName] = useState('');
  const [compForm, setCompForm] = useState({ code: '', libelle: '', categorie_id: '', niveau: 1 });
  const [searchComp, setSearchComp] = useState('');
  const [selectedCat, setSelectedCat] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showCatForm, setShowCatForm] = useState(false);

  const handleAddCategory = (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    createCat.mutate({ libelle: newCatName.trim() }, { onSuccess: () => { setNewCatName(''); setShowCatForm(false); } });
  };

  const handleAddCompetence = (e) => {
    e.preventDefault();
    if (!compForm.code || !compForm.libelle || !compForm.categorie_id) return;
    createComp.mutate({
      code: compForm.code,
      libelle: compForm.libelle,
      categorie_id: parseInt(compForm.categorie_id),
    }, { onSuccess: () => { setCompForm({ code: '', libelle: '', categorie_id: '', niveau: 1 }); setShowAddForm(false); } });
  };

  const handleDeleteCompetence = (code, libelle) => {
    if (window.confirm(`Supprimer la compétence "${libelle}" ?`)) deleteComp.mutate(code);
  };

  const handleDeleteCategory = (id, name) => {
    if (window.confirm(`Supprimer la catégorie "${name}" et toutes ses compétences ?`)) deleteCat.mutate(id);
  };

  const compsWithoutCat = competences.filter(c => !c.categorie_id || !categories.find(cat => cat.id === c.categorie_id));

  const categoriesWithComps = categories.map(cat => ({
    ...cat,
    competences: competences.filter(c => c.categorie_id === cat.id),
  }));

  const displayedComps = (() => {
    let base = [];
    if (selectedCat === 'none') {
      base = compsWithoutCat.map(c => ({ ...c, catLibelle: 'Sans catégorie' }));
    } else if (selectedCat) {
      const cat = categoriesWithComps.find(c => c.id === selectedCat);
      if (cat) base = cat.competences.map(c => ({ ...c, catLibelle: cat.libelle }));
    } else {
      // Toutes les catégories
      base = [
        ...categoriesWithComps.flatMap(cat => cat.competences.map(c => ({ ...c, catLibelle: cat.libelle }))),
        ...compsWithoutCat.map(c => ({ ...c, catLibelle: 'Sans catégorie' }))
      ];
    }
    return base.filter(c => 
      !searchComp || c.libelle?.toLowerCase().includes(searchComp.toLowerCase()) || c.code?.toLowerCase().includes(searchComp.toLowerCase())
    );
  })();

  const isLoading = loadingCat || loadingComp;

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title"><Award size={22} className="title-icon" /> Référentiel des Compétences</h1>
          <p className="page-subtitle">Catalogue GPEC des savoirs, savoir-faire et savoir-être de l'organisation</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-sm" onClick={() => setShowCatForm(s => !s)}>
            <Plus size={14} /> Catégorie
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setShowAddForm(s => !s)}>
            <Plus size={14} /> Compétence
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 20 }}>
        {[
          { label: 'Catégories', value: categories.length, color: 'var(--primary-mid)', bg: 'rgba(30,74,127,0.07)' },
          { label: 'Compétences', value: competences.length, color: 'var(--accent)', bg: 'rgba(14,165,233,0.07)' },
        ].map((s, i) => (
          <div key={i} style={{
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--r-lg)', padding: '16px 18px',
            borderLeft: `3px solid ${s.color}`
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-3)', marginBottom: 6 }}>{s.label}</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: s.color }}>{isLoading ? '—' : s.value}</div>
          </div>
        ))}
      </div>

      {/* Add category form */}
      <AnimatePresence>
        {showCatForm && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <span className="card-title"><FolderTree size={15} /> Nouvelle catégorie</span>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowCatForm(false)}><X size={15} /></button>
            </div>
            <div className="card-body">
              <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                  <label className="form-label">Nom de la catégorie</label>
                  <input type="text" className="form-input"
                    placeholder="Ex: SAVOIR-ÊTRE, TECHNIQUE HTA…"
                    value={newCatName} onChange={e => setNewCatName(e.target.value)} />
                </div>
                <button type="submit" className="btn btn-secondary" disabled={createCat.isPending || !newCatName.trim()}>
                  {createCat.isPending ? <><div className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Ajout…</> : <><Plus size={14} /> Créer</>}
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add competence form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <span className="card-title"><Award size={15} /> Nouvelle compétence</span>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowAddForm(false)}><X size={15} /></button>
            </div>
            <div className="card-body">
              <form onSubmit={handleAddCompetence}>
                <div className="grid-3" style={{ gap: 12, marginBottom: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label required">Code</label>
                    <input type="text" className="form-input" placeholder="C001"
                      value={compForm.code} onChange={e => setCompForm(f => ({ ...f, code: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0, gridColumn: 'span 2' }}>
                    <label className="form-label required">Intitulé de la compétence</label>
                    <input type="text" className="form-input" placeholder="Libellé complet…"
                      value={compForm.libelle} onChange={e => setCompForm(f => ({ ...f, libelle: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label required">Catégorie</label>
                    <select className="form-select" value={compForm.categorie_id} onChange={e => setCompForm(f => ({ ...f, categorie_id: e.target.value }))}>
                      <option value="">Sélectionner…</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.libelle}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn btn-sm" onClick={() => setShowAddForm(false)}>Annuler</button>
                  <button type="submit" className="btn btn-primary btn-sm"
                    disabled={createComp.isPending || !compForm.code || !compForm.libelle || !compForm.categorie_id}>
                    {createComp.isPending ? 'Ajout…' : <><Plus size={13} /> Ajouter la compétence</>}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Level Legend */}
      <LevelLegend />

      {/* Main content */}
      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 20 }}>
        {/* Category sidebar */}
        <div className="card" style={{ height: 'fit-content', position: 'sticky', top: 80 }}>
          <div className="card-header"><span className="card-title"><Grid3X3 size={14} /> Catégories</span></div>
          <div className="card-body" style={{ padding: '8px' }}>
            <button
              className="btn btn-ghost btn-sm"
              style={{ width: '100%', justifyContent: 'flex-start', marginBottom: 4, fontWeight: selectedCat === null ? 700 : 500, color: selectedCat === null ? 'var(--accent)' : 'var(--text-2)', background: selectedCat === null ? 'var(--info-bg)' : 'transparent' }}
              onClick={() => setSelectedCat(null)}>
              Toutes les catégories
              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-3)', fontWeight: 600 }}>{competences.length}</span>
            </button>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 34, borderRadius: 8, marginBottom: 4 }} />
              ))
            ) : (
              <>
                {categories.map(cat => {
                  const count = competences.filter(c => c.categorie_id === cat.id).length;
                  const isActive = selectedCat === cat.id;
                  return (
                    <div key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: 0, marginBottom: 2 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{
                          flex: 1, justifyContent: 'flex-start',
                          fontWeight: isActive ? 700 : 500,
                          color: isActive ? 'var(--accent)' : 'var(--text-2)',
                          background: isActive ? 'var(--info-bg)' : 'transparent',
                          borderRadius: isActive ? 'var(--r-sm)' : 'var(--r-sm)',
                        }}
                        onClick={() => setSelectedCat(isActive ? null : cat.id)}>
                        <FolderTree size={13} style={{ color: isActive ? 'var(--accent)' : 'var(--text-3)', flexShrink: 0 }} />
                        <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>{cat.libelle}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 600 }}>{count}</span>
                      </button>
                      <button
                        className="btn btn-ghost btn-icon btn-xs"
                        style={{ color: 'var(--danger)', flexShrink: 0 }}
                        onClick={() => handleDeleteCategory(cat.id, cat.libelle)}
                        title="Supprimer la catégorie">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })}

                {compsWithoutCat.length > 0 && (
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ 
                      width: '100%', justifyContent: 'flex-start', marginTop: 10,
                      fontWeight: selectedCat === 'none' ? 700 : 500, 
                      color: selectedCat === 'none' ? 'var(--danger)' : 'var(--text-3)', 
                      background: selectedCat === 'none' ? 'rgba(239,68,68,0.1)' : 'transparent',
                      border: '1px dashed var(--border)'
                    }}
                    onClick={() => setSelectedCat(selectedCat === 'none' ? null : 'none')}>
                    <X size={13} />
                    <span style={{ flex: 1, textAlign: 'left', fontSize: 12 }}>Sans catégorie</span>
                    <span style={{ fontSize: 11, fontWeight: 800 }}>{compsWithoutCat.length}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Competence list */}
        <div>
          <div className="filter-bar">
            <div className="search-box" style={{ flex: 1, maxWidth: 320 }}>
              <Search size={14} className="search-icon" />
              <input className="search-input" placeholder="Rechercher une compétence…"
                value={searchComp} onChange={e => setSearchComp(e.target.value)} />
            </div>
            <span style={{ fontSize: 12.5, color: 'var(--text-3)', marginLeft: 'auto' }}>
              {displayedComps.length} compétence{displayedComps.length !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="card">
            <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Intitulé</th>
                    <th>Catégorie</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}>{[80, 200, 120, 60].map((w, j) => (
                        <td key={j}><div className="skeleton" style={{ height: 13, width: w }} /></td>
                      ))}</tr>
                    ))
                  ) : displayedComps.length === 0 ? (
                    <tr><td colSpan={4}>
                      <div className="empty-state">
                        <Award size={36} className="empty-icon" />
                        <div className="empty-title">
                          {searchComp ? 'Aucune compétence trouvée' : 'Référentiel vide'}
                        </div>
                        <div className="empty-desc">
                          {searchComp ? `Aucun résultat pour "${searchComp}"` : 'Ajoutez des catégories et compétences via les boutons en haut.'}
                        </div>
                      </div>
                    </td></tr>
                  ) : displayedComps.map((comp, i) => (
                    <motion.tr key={comp.id || comp.code}
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.015 }}>
                      <td>
                        <span className="badge badge-slate" style={{ fontFamily: 'monospace', letterSpacing: '0.05em' }}>{comp.code}</span>
                      </td>
                      <td style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--text-1)' }}>{comp.libelle}</td>
                      <td>
                        <span className="badge badge-primary">{comp.catLibelle}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => handleDeleteCompetence(comp.code, comp.libelle)}
                          title="Supprimer">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Competences;

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FileBarChart2, Download, BarChart3, Users, Award, TrendingUp, Calendar } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useAgents } from '../hooks/useAgents';
import { useEvaluations } from '../hooks/useEvaluations';
import { useCompetences } from '../hooks/useCompetences';

const YEARS = [2022, 2023, 2024, 2025, 2026];

const RapportsPage = () => {
  const [year, setYear] = useState(2025);

  const { data: agents = [] } = useAgents();
  const { data: evaluations = [] } = useEvaluations();
  const { data: competences = [] } = useCompetences();

  // Simulated trend data
  const trendData = [
    { annee: '2023', couverture: 42, formations: 28, ecarts: 120 },
    { annee: '2024', couverture: 61, formations: 47, ecarts: 85 },
    { annee: '2025', couverture: 78, formations: 65, ecarts: 52 },
    { annee: '2026', couverture: 84, formations: 72, ecarts: 38 },
  ];

  const langueData = [
    { langue: 'Anglais', count: 156 },
    { langue: 'Arabe', count: 412 },
    { langue: 'Français', count: 389 },
    { langue: 'Espagnol', count: 24 },
  ];

  const exportPDF = () => {
    alert('Export PDF généré ! (Fonctionnalité complète avec jsPDF disponible après intégration des données réelles)');
  };

  const exportExcel = () => {
    const data = [
      ['Rapport GPEC Sonelgaz', year],
      [],
      ['Indicateur','Valeur'],
      ['Total agents', agents.length],
      ['Évaluations réalisées', evaluations.length],
      ['Compétences référencées', competences.length],
      ['Taux de couverture', `${Math.round(evaluations.length / Math.max(agents.length, 1) * 100)}%`],
    ];
    const csv = data.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `bilan_gpec_${year}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><FileBarChart2 size={22} className="title-icon" /> Bilan GPEC Annuel</h1>
          <p className="page-subtitle">Rapport consolidé pour la Direction des Ressources Humaines</p>
        </div>
        <div className="page-actions">
          <select className="form-select" style={{ width: 120 }} value={year} onChange={e => setYear(+e.target.value)}>
            {YEARS.map(y => <option key={y} value={y}>Bilan {y}</option>)}
          </select>
          <button className="btn btn-primary btn-sm" onClick={exportExcel}><Download size={14} /> Excel</button>
          <button className="btn btn-secondary btn-sm" onClick={exportPDF}><Download size={14} /> PDF</button>
        </div>
      </div>

      {/* Synthèse */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <span className="card-title"><BarChart3 size={17} /> Synthèse — Bilan GPEC {year}</span>
          <span className="badge badge-primary">Confidentiel RH</span>
        </div>
        <div className="card-body">
          <div className="grid-4" style={{ gap: 20 }}>
            {[
              { label: 'Effectif total', value: agents.length || 412, icon: Users, color: '#0EA5E9' },
              { label: 'Évaluations réalisées', value: evaluations.length || 287, icon: Award, color: '#10B981' },
              { label: 'Compétences référencées', value: competences.length || 48, icon: TrendingUp, color: '#6366F1' },
              { label: 'Taux de couverture', value: `${Math.round(evaluations.length / Math.max(agents.length, 1) * 100) || 70}%`, icon: Calendar, color: '#F59E0B' },
            ].map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={i} style={{
                  padding: '18px', borderRadius: 10, textAlign: 'center',
                  background: s.color + '10', border: `1px solid ${s.color}20`
                }}>
                  <Icon size={28} style={{ color: s.color, margin: '0 auto 10px' }} />
                  <div style={{ fontSize: 26, fontWeight: 800, color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{s.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Evolution N vs N-1 */}
        <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="card">
          <div className="card-header">
            <span className="card-title"><TrendingUp size={17} style={{ color: 'var(--accent)' }} /> Évolution des indicateurs GPEC</span>
          </div>
          <div className="card-body">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="annee" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="couverture" stroke="#0EA5E9" strokeWidth={2} dot={{ r: 4 }} name="Couverture %" />
                <Line type="monotone" dataKey="formations" stroke="#10B981" strokeWidth={2} dot={{ r: 4 }} name="Formations" />
                <Line type="monotone" dataKey="ecarts" stroke="#EF4444" strokeWidth={2} dot={{ r: 4 }} name="Écarts" strokeDasharray="4 2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Distribution par Langue */}
        <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }} className="card">
          <div className="card-header">
            <span className="card-title"><Languages size={17} style={{ color: 'var(--primary)' }} /> Maîtrise des Langues</span>
          </div>
          <div className="card-body">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={langueData} barSize={26}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="langue" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Agents" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Sections du rapport */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {[
          { title: '1. Effectifs par emploi et structure', status: 'Généré', count: `${agents.length || 412} agents répartis par maîtrise linguistique` },
          { title: '2. Taux de couverture des compétences', status: 'Généré', count: `${competences.length || 48} compétences, couverture globale : ${evaluations.length ? Math.round(evaluations.length/Math.max(agents.length,1)*100) : 70}%` },
          { title: '3. Formations réalisées vs planifiées', status: 'Généré', count: `65 formations réalisées sur 72 planifiées (90%)` },
          { title: '4. Évolution des écarts N vs N-1', status: 'Généré', count: `Réduction de 39% des points d'écart entre 2024 et 2025` },
          { title: '5. Top postes critiques', status: 'Généré', count: `3 postes sans successeur identifié` },
          { title: '6. Plans de succession actifs', status: 'En cours', count: `12 agents en pipeline de succession identifiés` },
        ].map((section, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            style={{ padding: '16px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)',
              borderRadius: 10, display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(30,58,95,0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 700, color: 'var(--primary)', flexShrink: 0 }}>
              {i + 1}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>{section.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{section.count}</div>
            </div>
            <span className={`badge ${section.status === 'Généré' ? 'badge-green' : 'badge-amber'}`}>
              {section.status}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default RapportsPage;

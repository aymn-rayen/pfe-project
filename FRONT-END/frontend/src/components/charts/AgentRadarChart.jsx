import React from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { motion } from 'framer-motion';

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 16px', boxShadow: 'var(--shadow-md)', minWidth: 180 }}>
        <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-1)', marginBottom: 8, fontSize: 13 }}>{label}</p>
        {payload.map((entry, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, fontSize: 12.5, marginBottom: 3 }}>
            <span style={{ color: entry.color, fontWeight: 600 }}>{entry.name}</span>
            <span style={{ fontWeight: 700, color: 'var(--text-1)' }}>{entry.value}/4</span>
          </div>
        ))}
        {payload.length === 2 && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span style={{ color: 'var(--text-3)' }}>Écart :</span>
            <span style={{ color: payload[0].value < payload[1].value ? '#EF4444' : '#10B981', fontWeight: 700 }}>
              {(payload[0].value - payload[1].value) > 0 ? '+' : ''}{(payload[0].value - payload[1].value).toFixed(0)}
            </span>
          </div>
        )}
      </div>
    );
  }
  return null;
};

const AgentRadarChart = ({ data }) => {
  const chartData = data && data.length > 0 ? data : [
    { subject: 'Management', A: 3, B: 4, fullMark: 4 },
    { subject: 'Technique HTA', A: 4, B: 3, fullMark: 4 },
    { subject: 'Communication', A: 2, B: 3, fullMark: 4 },
    { subject: 'Leadership', A: 3, B: 3, fullMark: 4 },
    { subject: 'Analyse & Reporting', A: 4, B: 4, fullMark: 4 },
    { subject: 'Sécurité', A: 2, B: 4, fullMark: 4 },
  ];

  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}
      style={{ width: '100%', height: 340 }}>
      <ResponsiveContainer>
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={chartData}>
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis dataKey="subject" tick={false} />
          <PolarRadiusAxis angle={30} domain={[0, 4]} tick={{ fill: 'var(--text-4)', fontSize: 10 }} axisLine={false} />
          <Radar name="Niveau Obtenu" dataKey="A" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.22} strokeWidth={2} />
          <Radar name="Niveau Requis" dataKey="B" stroke="#EF4444" fill="none" strokeWidth={2} strokeDasharray="5 3" />
          <Tooltip content={<CustomTooltip />} />
          <Legend 
            verticalAlign="top" 
            align="right"
            wrapperStyle={{ paddingBottom: 16, fontSize: 12, fontWeight: 600 }} 
            iconType="circle" 
          />
        </RadarChart>
      </ResponsiveContainer>
    </motion.div>
  );
};

export default AgentRadarChart;

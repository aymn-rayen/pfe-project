import React from 'react';
import { Database, Clock } from 'lucide-react';

const Referentiel = () => {
  return (
    <div className="placeholder-page animate-fade-in">
      <Database size={64} style={{ marginBottom: "1rem", color: "var(--border)" }} />
      <h2>Référentiel NOVA-RH</h2>
      <p style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "2rem" }}>
        <Clock size={16} /> Import brut en cours de développement
      </p>
      
      <div className="card" style={{ maxWidth: '800px', width: '100%', textAlign: 'left' }}>
        <div className="card-header">
          <h3 className="card-title">Données sources (Mockup)</h3>
        </div>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Matricule</th>
                <th>Nom</th>
                <th>Service</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>NV-1029</td>
                <td>BENSALEM Amine</td>
                <td>DSI</td>
                <td><span className="chip chip-gray">Synchronisé</span></td>
              </tr>
              <tr>
                <td>NV-1044</td>
                <td>MERZOUG Sara</td>
                <td>Exploitation</td>
                <td><span className="chip chip-gray">Synchronisé</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Referentiel;

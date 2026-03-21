import React from 'react';

const StatCard = ({ title, value, trend, isPositive }) => (
  <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
    <h3 style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</h3>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: '1rem' }}>
      <span style={{ fontSize: '2rem', fontWeight: 700 }}>{value}</span>
      <span className={isPositive ? 'badge badge-green' : 'badge badge-blue'}>{trend}</span>
    </div>
  </div>
);

const DashboardOverview = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
        <StatCard title="Utilisateurs Actifs" value="1,248" trend="+12%" isPositive={true} />
        <StatCard title="Alertes Systèmes" value="3" trend="-2" isPositive={true} />
        <StatCard title="Organisations" value="42" trend="stable" isPositive={false} />
        <StatCard title="Latence API" value="24ms" trend="-3ms" isPositive={true} />
      </div>

      <div className="glass-panel" style={{ padding: '2rem', minHeight: '400px' }}>
        <h2 style={{ marginBottom: '1.5rem', fontSize: '1.1rem' }}>Journal d'Activité Récente</h2>
        <div style={{ borderLeft: '2px solid var(--border-color)', paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {[
            { tag: 'Securité', text: 'Nouvelle connexion Super Admin locale (IP: 192.168.1.45)', time: 'Il y a 5 min' },
            { tag: 'Déploiement', text: 'Nouveau conteneur grafana instancié via docker-compose', time: 'Il y a 12 min' },
            { tag: 'Base de données', text: 'Sauvegarde automatique des télémétries réussie', time: 'Il y a 1 heure' },
            { tag: 'Alerte Modèle', text: 'La détection d\'anomalies signale un pic de charge - Site Omega', time: 'Il y a 3 heures' }
          ].map((log, i) => (
            <div key={i} style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '-1.85rem', top: '0.25rem', width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent-primary)', boxShadow: '0 0 10px var(--accent-glow)' }} />
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                <span className="badge badge-blue">{log.tag}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{log.time}</span>
              </div>
              <p style={{ margin: 0 }}>{log.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default DashboardOverview;

import React from 'react';

const UsersManagement = () => {
  const users = [
    { id: '1', name: 'Alice Dubois', email: 'alice@voltguard.io', role: 'Super Admin', status: 'Actif', lastLogin: 'Aujourd\'hui' },
    { id: '2', name: 'Bob Martin', email: 'bob@voltguard.io', role: 'Manager', status: 'Actif', lastLogin: 'Hier' },
    { id: '3', name: 'Claire Leroy', email: 'claire@industries.com', role: 'Viewer', status: 'Inactif', lastLogin: 'Il y a 2 mois' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <input type="text" className="input-control" placeholder="Rechercher un utilisateur (nom, email)..." style={{ maxWidth: '400px' }} />
        <button className="btn btn-primary">➕ Nouvel Utilisateur</button>
      </div>

      <div className="glass-panel table-container">
        <table>
          <thead>
            <tr>
              <th>Utilisateur</th>
              <th>Email</th>
              <th>Rôle Global</th>
              <th>Statut</th>
              <th>Dernière Connexion</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td style={{ fontWeight: 500 }}>{u.name}</td>
                <td style={{ color: 'var(--text-secondary)' }}>{u.email}</td>
                <td><span className="badge badge-blue">{u.role}</span></td>
                <td>
                  <span className={u.status === 'Actif' ? 'badge badge-green' : 'badge'} style={u.status !== 'Actif' ? { background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' } : {}}>
                    {u.status}
                  </span>
                </td>
                <td style={{ color: 'var(--text-secondary)' }}>{u.lastLogin}</td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn" style={{ padding: '0.4rem 0.8rem', background: 'var(--bg-tertiary)' }}>Éditer</button>
                    <button className="btn btn-danger" style={{ padding: '0.4rem 0.8rem' }}>Ban</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default UsersManagement;

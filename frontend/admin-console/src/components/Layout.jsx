import React from 'react';
import Sidebar from './Sidebar';

const Layout = ({ currentView, setCurrentView, children }) => {
  return (
    <div className="app-container">
      <Sidebar currentView={currentView} setCurrentView={setCurrentView} />
      <main className="main-content">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', height: 'var(--header-height)' }}>
          <h1 className="animate-fade-in" style={{ textTransform: 'capitalize' }}>{currentView.replace('-', ' ')}</h1>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="btn" style={{ background: 'var(--bg-tertiary)' }}>Rechercher...</button>
            <button className="btn" style={{ background: 'var(--bg-tertiary)' }}>🔔 <span style={{position:'absolute', top: 15, right: 35, background:'var(--danger)', width: 8, height: 8, borderRadius: '50%'}}></span></button>
          </div>
        </header>
        <div className="animate-fade-in" style={{ flex: 1 }}>
          {children}
        </div>
      </main>
    </div>
  );
};
export default Layout;

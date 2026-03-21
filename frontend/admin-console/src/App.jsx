import React, { useState } from 'react';
import Layout from './components/Layout';
import DashboardOverview from './pages/DashboardOverview';
import UsersManagement from './pages/UsersManagement';

function App() {
  const [currentView, setCurrentView] = useState('dashboard');

  const renderView = () => {
    switch(currentView) {
      case 'dashboard': return <DashboardOverview />;
      case 'users': return <UsersManagement />;
      default: return <DashboardOverview />;
    }
  };

  return (
    <Layout currentView={currentView} setCurrentView={setCurrentView}>
      {renderView()}
    </Layout>
  );
}

export default App;

import React, { useState, useEffect } from 'react';
import {
  Zap,
  Activity,
  Lock,
  Thermometer,
  Gauge,
  BatteryCharging,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';
import { useAuth } from '@/context/AuthContext';
import MetricCard from './MetricCard';
import StatusBadge from './StatusBadge';
import AlertsList from './AlertsList';
import './Dashboard.scss';

/**
 * Dashboard principal VoltGuard
 *
 * Interface style GTC (Gestion Technique Centralisée) pour le monitoring
 * en temps réel des installations électriques.
 *
 * Analogie Électricien:
 * C'est l'écran de supervision d'une armoire TGBT:
 * - Voyants d'état (vert/orange/rouge)
 * - Courbes de charge en temps réel
 * - Alertes défauts
 * - Valeurs instantanées (V, A, kW, cos φ)
 */

// Types pour les données
interface PowerData {
  time: string;
  consumption: number;
  voltage: number;
  current: number;
}

type SystemStatus = 'SECURE' | 'WARNING' | 'CRITICAL';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<PowerData[]>([]);
  const [systemStatus] = useState<SystemStatus>('SECURE');
  const [isLive, setIsLive] = useState(true);

  // Simulation de récupération de données depuis l'API
  useEffect(() => {
    // TODO: Remplacer par un vrai appel API avec le JWT
    const mockData: PowerData[] = [
      { time: '08:00', consumption: 120, voltage: 231, current: 45 },
      { time: '09:00', consumption: 280, voltage: 229, current: 89 },
      { time: '10:00', consumption: 450, voltage: 228, current: 142 },
      { time: '11:00', consumption: 380, voltage: 230, current: 118 },
      { time: '12:00', consumption: 520, voltage: 227, current: 165 },
      { time: '13:00', consumption: 340, voltage: 231, current: 108 },
      { time: '14:00', consumption: 480, voltage: 229, current: 152 },
      { time: '15:00', consumption: 520, voltage: 228, current: 168 },
      { time: '16:00', consumption: 410, voltage: 230, current: 132 },
      { time: '17:00', consumption: 280, voltage: 232, current: 88 },
    ];
    setData(mockData);

    // Simulation de mise à jour temps réel
    const interval = setInterval(() => {
      if (isLive) {
        setData((prev) => {
          const newPoint: PowerData = {
            time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            consumption: Math.floor(Math.random() * 200) + 300,
            voltage: Math.floor(Math.random() * 10) + 225,
            current: Math.floor(Math.random() * 50) + 100,
          };
          return [...prev.slice(-9), newPoint];
        });
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [isLive]);

  // Calcul des métriques
  const currentConsumption = data[data.length - 1]?.consumption || 0;
  const currentVoltage = data[data.length - 1]?.voltage || 0;
  const currentCurrent = data[data.length - 1]?.current || 0;
  const powerFactor = 0.92; // cos φ simulé

  return (
    <div className="dashboard">
      {/* HEADER */}
      <header className="dashboard-header">
        <div className="header-left">
          <h1 className="dashboard-title">
            <Zap className="title-icon" />
            VoltGuard Platform
          </h1>
          <span className="header-welcome">
            Bienvenue, {user?.firstName} {user?.lastName}
          </span>
        </div>

        <div className="header-right">
          <button
            className={`live-toggle ${isLive ? 'active' : ''}`}
            onClick={() => setIsLive(!isLive)}
          >
            {isLive ? <Wifi size={16} /> : <WifiOff size={16} />}
            {isLive ? 'LIVE' : 'PAUSED'}
          </button>

          <StatusBadge status={systemStatus} />
        </div>
      </header>

      {/* METRICS GRID */}
      <section className="metrics-grid">
        <MetricCard
          title="Puissance Active"
          value={`${(currentConsumption / 1000).toFixed(2)} kW`}
          icon={<Activity />}
          color="blue"
          trend={+5.2}
        />
        <MetricCard
          title="Tension Phase 1"
          value={`${currentVoltage} V`}
          icon={<Zap />}
          color="yellow"
          status={currentVoltage < 220 ? 'warning' : 'normal'}
        />
        <MetricCard
          title="Courant"
          value={`${currentCurrent} A`}
          icon={<Gauge />}
          color="purple"
        />
        <MetricCard
          title="Facteur de Puissance"
          value={powerFactor.toFixed(2)}
          icon={<BatteryCharging />}
          color="green"
          subtitle="cos φ"
        />
        <MetricCard
          title="Température TGBT"
          value="42°C"
          icon={<Thermometer />}
          color="orange"
          status="normal"
        />
        <MetricCard
          title="Sessions Actives"
          value="12"
          icon={<Lock />}
          color="cyan"
        />
      </section>

      {/* CHARTS */}
      <section className="charts-section">
        {/* Main Chart - Consumption */}
        <div className="chart-card chart-card--large">
          <div className="chart-header">
            <h2>Analyse de Charge (Real-time)</h2>
            <div className="chart-legend">
              <span className="legend-item legend-item--blue">
                <span className="legend-dot" />
                Consommation (W)
              </span>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorConsumption" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                  }}
                  labelStyle={{ color: '#f1f5f9' }}
                />
                <Area
                  type="monotone"
                  dataKey="consumption"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#colorConsumption)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Voltage Chart */}
        <div className="chart-card">
          <div className="chart-header">
            <h2>Tension (V)</h2>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} />
                <YAxis domain={[210, 250]} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="voltage"
                  stroke="#facc15"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Current Chart */}
        <div className="chart-card">
          <div className="chart-header">
            <h2>Intensité (A)</h2>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="current"
                  stroke="#a855f7"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* ALERTS */}
      <section className="alerts-section">
        <AlertsList />
      </section>
    </div>
  );
};

export default Dashboard;

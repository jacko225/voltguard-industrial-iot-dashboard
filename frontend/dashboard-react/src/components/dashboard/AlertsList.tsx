import React, { useState } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle,
  Clock,
  MapPin,
} from 'lucide-react';
import clsx from 'clsx';
import type { Alert, AlertSeverity } from '@/types';

/**
 * Liste des alertes du système
 *
 * Affiche les alertes actives avec possibilité d'acquittement.
 *
 * Analogie Électricien:
 * Comme le journal des défauts d'un automate:
 * - Rouge = Défaut critique (ex: court-circuit)
 * - Orange = Avertissement (ex: surcharge)
 * - Bleu = Information (ex: maintenance)
 */

// Mock data pour la démo
const mockAlerts: Alert[] = [
  {
    id: '1',
    equipmentId: 'TGBT-01',
    equipmentName: 'TGBT Principal - Bâtiment A',
    type: 'OVER_CURRENT',
    message: 'Dépassement seuil intensité Phase 2 (>125A)',
    severity: 'warning',
    status: 'active',
    createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
  },
  {
    id: '2',
    equipmentId: 'TD-03',
    equipmentName: 'Tableau Divisionnaire - Atelier',
    type: 'VOLTAGE_DROP',
    message: 'Chute de tension détectée (218V < 220V)',
    severity: 'critical',
    status: 'active',
    createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
  },
  {
    id: '3',
    equipmentId: 'CPT-02',
    equipmentName: 'Compteur Énergie - Zone Nord',
    type: 'MAINTENANCE',
    message: 'Calibration programmée dans 7 jours',
    severity: 'info',
    status: 'active',
    createdAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
  },
  {
    id: '4',
    equipmentId: 'TGBT-01',
    equipmentName: 'TGBT Principal - Bâtiment A',
    type: 'TEMPERATURE',
    message: 'Température élevée détectée (48°C)',
    severity: 'warning',
    status: 'acknowledged',
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    acknowledgedAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    acknowledgedBy: 'Jean D.',
  },
];

const AlertsList: React.FC = () => {
  const [alerts, setAlerts] = useState<Alert[]>(mockAlerts);
  const [filter, setFilter] = useState<'all' | AlertSeverity>('all');

  const filteredAlerts = alerts.filter(
    (alert) => filter === 'all' || alert.severity === filter
  );

  const handleAcknowledge = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((alert) =>
        alert.id === alertId
          ? {
              ...alert,
              status: 'acknowledged',
              acknowledgedAt: new Date().toISOString(),
              acknowledgedBy: 'Utilisateur',
            }
          : alert
      )
    );
  };

  const severityConfig: Record<
    AlertSeverity,
    { icon: typeof AlertTriangle; className: string }
  > = {
    critical: { icon: AlertCircle, className: 'alert-item--critical' },
    warning: { icon: AlertTriangle, className: 'alert-item--warning' },
    info: { icon: Info, className: 'alert-item--info' },
  };

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffMins < 1440) return `Il y a ${Math.floor(diffMins / 60)}h`;
    return date.toLocaleDateString('fr-FR');
  };

  const activeCount = alerts.filter((a) => a.status === 'active').length;
  const criticalCount = alerts.filter(
    (a) => a.severity === 'critical' && a.status === 'active'
  ).length;

  return (
    <div className="alerts-list">
      {/* Header */}
      <div className="alerts-header">
        <div className="alerts-title">
          <AlertTriangle className="title-icon" />
          <h2>Alertes & Événements</h2>
          <span className="alerts-count">
            {activeCount} active{activeCount > 1 ? 's' : ''}
            {criticalCount > 0 && (
              <span className="critical-badge">{criticalCount} critique{criticalCount > 1 ? 's' : ''}</span>
            )}
          </span>
        </div>

        {/* Filters */}
        <div className="alerts-filters">
          <button
            className={clsx('filter-btn', filter === 'all' && 'active')}
            onClick={() => setFilter('all')}
          >
            Toutes
          </button>
          <button
            className={clsx('filter-btn filter-btn--critical', filter === 'critical' && 'active')}
            onClick={() => setFilter('critical')}
          >
            Critiques
          </button>
          <button
            className={clsx('filter-btn filter-btn--warning', filter === 'warning' && 'active')}
            onClick={() => setFilter('warning')}
          >
            Warnings
          </button>
          <button
            className={clsx('filter-btn filter-btn--info', filter === 'info' && 'active')}
            onClick={() => setFilter('info')}
          >
            Infos
          </button>
        </div>
      </div>

      {/* List */}
      <div className="alerts-content">
        {filteredAlerts.length === 0 ? (
          <div className="alerts-empty">
            <CheckCircle size={48} />
            <p>Aucune alerte à afficher</p>
          </div>
        ) : (
          <ul className="alerts-items">
            {filteredAlerts.map((alert) => {
              const { icon: Icon, className } = severityConfig[alert.severity];

              return (
                <li
                  key={alert.id}
                  className={clsx(
                    'alert-item',
                    className,
                    alert.status === 'acknowledged' && 'alert-item--acknowledged'
                  )}
                >
                  <div className="alert-icon">
                    <Icon size={20} />
                  </div>

                  <div className="alert-content">
                    <div className="alert-header">
                      <span className="alert-type">{alert.type}</span>
                      <span className="alert-time">
                        <Clock size={12} />
                        {formatTime(alert.createdAt)}
                      </span>
                    </div>

                    <p className="alert-message">{alert.message}</p>

                    <div className="alert-meta">
                      <span className="alert-equipment">
                        <MapPin size={12} />
                        {alert.equipmentName}
                      </span>
                    </div>

                    {alert.status === 'acknowledged' && (
                      <div className="alert-acknowledged">
                        <CheckCircle size={12} />
                        Acquitté par {alert.acknowledgedBy}
                      </div>
                    )}
                  </div>

                  {alert.status === 'active' && (
                    <button
                      className="alert-action"
                      onClick={() => handleAcknowledge(alert.id)}
                    >
                      Acquitter
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AlertsList;

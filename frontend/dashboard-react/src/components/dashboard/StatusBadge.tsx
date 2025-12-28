import React from 'react';
import { ShieldCheck, ShieldAlert, ShieldX } from 'lucide-react';
import clsx from 'clsx';

/**
 * Badge de statut système
 *
 * Affiche l'état global du système de monitoring.
 * Utilise des couleurs et icônes pour une identification rapide.
 */

type Status = 'SECURE' | 'WARNING' | 'CRITICAL';

interface StatusBadgeProps {
  status: Status;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const config = {
    SECURE: {
      icon: ShieldCheck,
      label: 'SYSTÈME SÉCURISÉ',
      className: 'status-badge--secure',
    },
    WARNING: {
      icon: ShieldAlert,
      label: 'ATTENTION',
      className: 'status-badge--warning',
    },
    CRITICAL: {
      icon: ShieldX,
      label: 'ALERTE CRITIQUE',
      className: 'status-badge--critical',
    },
  };

  const { icon: Icon, label, className } = config[status];

  return (
    <div className={clsx('status-badge', className)}>
      <Icon size={18} />
      <span>{label}</span>
    </div>
  );
};

export default StatusBadge;

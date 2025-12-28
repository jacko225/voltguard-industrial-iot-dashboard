import React, { ReactNode } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import clsx from 'clsx';

/**
 * Carte de métrique pour le dashboard
 *
 * Affiche une valeur clé avec:
 * - Icône représentative
 * - Tendance (hausse/baisse)
 * - État (normal/warning/critical)
 *
 * Analogie Électricien:
 * Comme un voyant lumineux sur un tableau électrique:
 * - Vert = nominal
 * - Orange = attention
 * - Rouge = défaut
 */

type CardColor = 'blue' | 'yellow' | 'green' | 'red' | 'purple' | 'orange' | 'cyan';
type CardStatus = 'normal' | 'warning' | 'critical';

interface MetricCardProps {
  title: string;
  value: string;
  icon: ReactNode;
  color?: CardColor;
  trend?: number;
  status?: CardStatus;
  subtitle?: string;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  icon,
  color = 'blue',
  trend,
  status = 'normal',
  subtitle,
}) => {
  const colorClasses: Record<CardColor, string> = {
    blue: 'metric-card--blue',
    yellow: 'metric-card--yellow',
    green: 'metric-card--green',
    red: 'metric-card--red',
    purple: 'metric-card--purple',
    orange: 'metric-card--orange',
    cyan: 'metric-card--cyan',
  };

  const statusClasses: Record<CardStatus, string> = {
    normal: '',
    warning: 'metric-card--warning',
    critical: 'metric-card--critical',
  };

  return (
    <div
      className={clsx(
        'metric-card',
        colorClasses[color],
        statusClasses[status]
      )}
    >
      <div className="metric-content">
        <p className="metric-title">{title}</p>
        <p className="metric-value">
          {value}
          {subtitle && <span className="metric-subtitle">{subtitle}</span>}
        </p>

        {trend !== undefined && (
          <div className={clsx('metric-trend', trend >= 0 ? 'positive' : 'negative')}>
            {trend >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            <span>{Math.abs(trend)}%</span>
          </div>
        )}
      </div>

      <div className="metric-icon">
        {icon}
      </div>

      {/* Status indicator LED */}
      {status !== 'normal' && (
        <div className={clsx('status-led', `status-led--${status}`)} />
      )}
    </div>
  );
};

export default MetricCard;

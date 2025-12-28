// =============================================================================
// VOLTGUARD API GATEWAY - Health Aggregator
// =============================================================================
//
// Agrège l'état de santé de tous les microservices.
//
// ANALOGIE ÉLECTRICIEN:
// Comme le tableau synoptique dans une salle de contrôle GTC :
// - Vue d'ensemble de tous les équipements
// - Voyants verts/orange/rouges par zone
// - Historique des défauts
//
// =============================================================================

import axios from 'axios';
import config from '../config';
import logger from '../utils/logger';
import { getCircuitBreakerStatus } from './circuitBreaker';

// =============================================================================
// TYPES
// =============================================================================

type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

interface ServiceHealth {
  name: string;
  status: HealthStatus;
  responseTime?: number;
  lastCheck: string;
  details?: Record<string, unknown>;
  error?: string;
}

interface AggregatedHealth {
  status: HealthStatus;
  timestamp: string;
  gateway: {
    status: 'healthy';
    uptime: number;
    version: string;
  };
  services: ServiceHealth[];
  circuitBreakers: Record<string, { state: string; stats: unknown }>;
  summary: {
    total: number;
    healthy: number;
    degraded: number;
    unhealthy: number;
  };
}

// =============================================================================
// HEALTH CHECK
// =============================================================================

// Timestamp de démarrage pour calculer l'uptime
const startTime = Date.now();

/**
 * Vérifie la santé d'un service individuel.
 */
const checkServiceHealth = async (
  name: string,
  url: string,
  healthPath: string,
  timeout: number
): Promise<ServiceHealth> => {
  const startMs = Date.now();

  try {
    const response = await axios.get(`${url}${healthPath}`, {
      timeout,
      validateStatus: (status) => status < 500,
    });

    const responseTime = Date.now() - startMs;

    // Détermine le statut basé sur le code HTTP et le temps de réponse
    let status: HealthStatus = 'healthy';

    if (response.status >= 400) {
      status = 'unhealthy';
    } else if (responseTime > timeout * 0.8) {
      // Si le temps de réponse dépasse 80% du timeout, on considère dégradé
      status = 'degraded';
    }

    return {
      name,
      status,
      responseTime,
      lastCheck: new Date().toISOString(),
      details: response.data,
    };
  } catch (error) {
    const responseTime = Date.now() - startMs;

    logger.warn(`Health check failed for ${name}: ${(error as Error).message}`);

    return {
      name,
      status: 'unhealthy',
      responseTime,
      lastCheck: new Date().toISOString(),
      error: (error as Error).message,
    };
  }
};

/**
 * Agrège la santé de tous les services.
 */
export const aggregateHealth = async (): Promise<AggregatedHealth> => {
  const services: ServiceHealth[] = [];

  // Vérification de chaque service configuré
  const serviceChecks = Object.entries(config.services).map(
    async ([key, serviceConfig]) => {
      if (!serviceConfig) return null;

      const health = await checkServiceHealth(
        serviceConfig.name,
        serviceConfig.url,
        serviceConfig.healthPath,
        serviceConfig.timeout
      );

      return health;
    }
  );

  const results = await Promise.all(serviceChecks);
  results.forEach((result) => {
    if (result) services.push(result);
  });

  // Calcul du résumé
  const summary = {
    total: services.length,
    healthy: services.filter((s) => s.status === 'healthy').length,
    degraded: services.filter((s) => s.status === 'degraded').length,
    unhealthy: services.filter((s) => s.status === 'unhealthy').length,
  };

  // Détermination du statut global
  let globalStatus: HealthStatus = 'healthy';
  if (summary.unhealthy > 0) {
    globalStatus = summary.unhealthy === summary.total ? 'unhealthy' : 'degraded';
  } else if (summary.degraded > 0) {
    globalStatus = 'degraded';
  }

  return {
    status: globalStatus,
    timestamp: new Date().toISOString(),
    gateway: {
      status: 'healthy',
      uptime: Math.floor((Date.now() - startTime) / 1000),
      version: '1.0.0',
    },
    services,
    circuitBreakers: getCircuitBreakerStatus(),
    summary,
  };
};

/**
 * Health check simplifié pour Kubernetes liveness probe.
 */
export const livenessCheck = (): { alive: boolean; uptime: number } => {
  return {
    alive: true,
    uptime: Math.floor((Date.now() - startTime) / 1000),
  };
};

/**
 * Health check pour Kubernetes readiness probe.
 * La gateway est prête si au moins un service backend est accessible.
 */
export const readinessCheck = async (): Promise<{
  ready: boolean;
  services: Record<string, boolean>;
}> => {
  const health = await aggregateHealth();

  // Prêt si au moins un service est healthy
  const ready = health.summary.healthy > 0;

  const services: Record<string, boolean> = {};
  health.services.forEach((s) => {
    services[s.name] = s.status === 'healthy';
  });

  return { ready, services };
};

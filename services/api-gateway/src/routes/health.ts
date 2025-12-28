// =============================================================================
// VOLTGUARD API GATEWAY - Routes Health
// =============================================================================
//
// Endpoints de surveillance de la santé du système.
//
// ANALOGIE ÉLECTRICIEN:
// Comme les voyants de marche sur le tableau général :
// - /health : État détaillé de tous les départs
// - /live : Voyant de présence tension
// - /ready : Voyant de prêt à fonctionner
//
// =============================================================================

import { Router, Request, Response } from 'express';
import {
  aggregateHealth,
  livenessCheck,
  readinessCheck,
} from '../services/healthAggregator';
import {
  getCircuitBreakerStatus,
  forceOpen,
  forceClose,
} from '../services/circuitBreaker';
import logger from '../utils/logger';

const router = Router();

// =============================================================================
// HEALTH CHECK COMPLET
// =============================================================================

/**
 * GET /health
 * Retourne l'état de santé agrégé de tous les services.
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    const health = await aggregateHealth();

    // Code HTTP basé sur le statut
    const statusCode = health.status === 'healthy' ? 200 : health.status === 'degraded' ? 200 : 503;

    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Erreur lors de la vérification de santé',
      error: (error as Error).message,
    });
  }
});

// =============================================================================
// KUBERNETES PROBES
// =============================================================================

/**
 * GET /live
 * Liveness probe pour Kubernetes.
 * Indique si le processus est vivant.
 */
router.get('/live', (req: Request, res: Response) => {
  const result = livenessCheck();
  res.status(200).json(result);
});

/**
 * GET /ready
 * Readiness probe pour Kubernetes.
 * Indique si la gateway est prête à recevoir du trafic.
 */
router.get('/ready', async (req: Request, res: Response) => {
  try {
    const result = await readinessCheck();
    const statusCode = result.ready ? 200 : 503;
    res.status(statusCode).json(result);
  } catch (error) {
    res.status(503).json({
      ready: false,
      error: (error as Error).message,
    });
  }
});

// =============================================================================
// CIRCUIT BREAKERS
// =============================================================================

/**
 * GET /health/circuits
 * Retourne l'état de tous les circuit breakers.
 */
router.get('/health/circuits', (req: Request, res: Response) => {
  const status = getCircuitBreakerStatus();
  res.json({
    timestamp: new Date().toISOString(),
    circuits: status,
  });
});

/**
 * POST /health/circuits/:service/open
 * Force l'ouverture d'un circuit breaker (maintenance).
 * Nécessite une authentification ADMIN en production.
 */
router.post('/health/circuits/:service/open', (req: Request, res: Response) => {
  const { service } = req.params;

  // En production, vérifier les droits admin
  // if (!req.user?.roles.includes('ADMIN')) {
  //   return res.status(403).json({ error: 'Admin required' });
  // }

  const success = forceOpen(service);

  if (success) {
    logger.warn(`Circuit ${service} forcé OUVERT par ${req.ip}`);
    res.json({
      message: `Circuit ${service} ouvert`,
      service,
      state: 'OPEN',
    });
  } else {
    res.status(404).json({
      error: 'Circuit breaker not found',
      service,
    });
  }
});

/**
 * POST /health/circuits/:service/close
 * Force la fermeture d'un circuit breaker.
 */
router.post('/health/circuits/:service/close', (req: Request, res: Response) => {
  const { service } = req.params;

  const success = forceClose(service);

  if (success) {
    logger.info(`Circuit ${service} forcé FERMÉ par ${req.ip}`);
    res.json({
      message: `Circuit ${service} fermé`,
      service,
      state: 'CLOSED',
    });
  } else {
    res.status(404).json({
      error: 'Circuit breaker not found',
      service,
    });
  }
});

// =============================================================================
// MÉTRIQUES
// =============================================================================

/**
 * GET /metrics
 * Retourne les métriques au format Prometheus.
 * (Simplifié pour le portfolio)
 */
router.get('/metrics', async (req: Request, res: Response) => {
  try {
    const health = await aggregateHealth();

    // Format Prometheus simplifié
    const metrics = [
      '# HELP voltguard_gateway_up Gateway is up',
      '# TYPE voltguard_gateway_up gauge',
      `voltguard_gateway_up 1`,
      '',
      '# HELP voltguard_gateway_uptime_seconds Gateway uptime in seconds',
      '# TYPE voltguard_gateway_uptime_seconds counter',
      `voltguard_gateway_uptime_seconds ${health.gateway.uptime}`,
      '',
      '# HELP voltguard_services_total Total number of backend services',
      '# TYPE voltguard_services_total gauge',
      `voltguard_services_total ${health.summary.total}`,
      '',
      '# HELP voltguard_services_healthy Number of healthy services',
      '# TYPE voltguard_services_healthy gauge',
      `voltguard_services_healthy ${health.summary.healthy}`,
      '',
      '# HELP voltguard_services_unhealthy Number of unhealthy services',
      '# TYPE voltguard_services_unhealthy gauge',
      `voltguard_services_unhealthy ${health.summary.unhealthy}`,
    ];

    // Ajout des métriques par service
    health.services.forEach((service) => {
      const statusValue = service.status === 'healthy' ? 1 : 0;
      metrics.push(`voltguard_service_status{service="${service.name}"} ${statusValue}`);

      if (service.responseTime) {
        metrics.push(
          `voltguard_service_response_time_ms{service="${service.name}"} ${service.responseTime}`
        );
      }
    });

    res.type('text/plain').send(metrics.join('\n'));
  } catch (error) {
    res.status(500).send('# Error generating metrics');
  }
});

export default router;

// =============================================================================
// VOLTGUARD API GATEWAY - Point d'entrée
// =============================================================================
//
// Gateway principale de la plateforme VoltGuard IoT.
//
// RÔLE:
// Point d'entrée unique pour tous les clients (Dashboard, Mobile, API).
// Centralise l'authentification, le rate limiting et le routing.
//
// ANALOGIE ÉLECTRICIEN:
// Comme le TGBT (Tableau Général Basse Tension) d'une installation :
// - Point d'entrée unique de l'énergie (requêtes)
// - Protections centralisées (sécurité, rate limiting)
// - Distribution vers les sous-tableaux (microservices)
// - Comptage et monitoring (logs, métriques)
//
// ARCHITECTURE:
// Client → Gateway → [Auth Service | Analytics Service | ...]
//              ↓
//         Rate Limiting
//         JWT Validation
//         Circuit Breaker
//         Logging/Metrics
//
// =============================================================================

import express, { Express, Request, Response, NextFunction } from 'express';
import morgan from 'morgan';

import config from './config';
import logger, { logRequest, logResponse } from './utils/logger';
import {
  helmetMiddleware,
  corsMiddleware,
  globalRateLimiter,
  requestIdMiddleware,
  additionalSecurityHeaders,
  suspiciousRequestDetector,
  ipBlacklist,
} from './middleware';
import { healthRouter, proxyRouter } from './routes';

// =============================================================================
// APPLICATION EXPRESS
// =============================================================================

const app: Express = express();

// =============================================================================
// MIDDLEWARE DE BASE
// =============================================================================

// Trust proxy (nécessaire derrière un load balancer/reverse proxy)
app.set('trust proxy', 1);

// Request ID pour le tracing
app.use(requestIdMiddleware);

// Sécurité HTTP headers
app.use(helmetMiddleware);

// CORS
app.use(corsMiddleware);

// Headers de sécurité additionnels
app.use(additionalSecurityHeaders);

// IP Blacklist
app.use(ipBlacklist);

// Rate limiting global
app.use(globalRateLimiter);

// Détection des requêtes suspectes
app.use(suspiciousRequestDetector);

// Body parsing - SAUF pour les routes proxy /api/* qui doivent streamer le body
app.use((req, res, next) => {
  // Ne pas parser le body pour les routes proxy
  if (req.path.startsWith('/api/')) {
    return next();
  }
  express.json({ limit: '10kb' })(req, res, next);
});
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  express.urlencoded({ extended: true, limit: '10kb' })(req, res, next);
});

// Logging HTTP (format différent selon l'environnement)
const morganFormat = config.isProduction
  ? ':remote-addr - :method :url :status :response-time ms'
  : 'dev';

app.use(
  morgan(morganFormat, {
    stream: {
      write: (message: string) => logger.info(message.trim()),
    },
    skip: (req) => req.path === '/live' || req.path === '/ready', // Skip health checks
  })
);

// =============================================================================
// ROUTES
// =============================================================================

// Route racine - Info de la gateway
app.get('/', (req: Request, res: Response) => {
  res.json({
    service: 'VoltGuard API Gateway',
    version: '1.0.0',
    description: 'Point d\'entrée unifié pour la plateforme VoltGuard IoT',
    documentation: '/docs',
    health: '/health',
    endpoints: {
      auth: '/api/auth/*',
      analytics: '/api/analytics/*',
    },
    timestamp: new Date().toISOString(),
  });
});

// Documentation simple
app.get('/docs', (req: Request, res: Response) => {
  res.json({
    title: 'VoltGuard API Gateway Documentation',
    version: '1.0.0',
    baseUrl: `http://localhost:${config.port}`,
    endpoints: {
      // Health & Monitoring
      health: {
        'GET /health': 'État agrégé de tous les services',
        'GET /live': 'Liveness probe (Kubernetes)',
        'GET /ready': 'Readiness probe (Kubernetes)',
        'GET /metrics': 'Métriques Prometheus',
        'GET /health/circuits': 'État des circuit breakers',
      },
      // Authentication
      auth: {
        'POST /api/auth/login': 'Connexion utilisateur',
        'POST /api/auth/register': 'Inscription utilisateur',
        'POST /api/auth/refresh': 'Rafraîchir le token JWT',
        'GET /api/auth/me': 'Profil utilisateur (auth required)',
      },
      // Analytics
      analytics: {
        'POST /api/analytics/predict': 'Prédiction de charge (auth required)',
        'POST /api/analytics/anomaly/analyze': 'Détection d\'anomalies (OPERATOR+)',
        'GET /api/analytics/health': 'Health du service analytics',
      },
    },
    authentication: {
      type: 'Bearer Token',
      header: 'Authorization: Bearer <jwt_token>',
      note: 'Obtenir un token via POST /api/auth/login',
    },
    rateLimits: {
      global: `${config.rateLimit.global.max} req/${config.rateLimit.global.windowMs / 1000}s`,
      auth: `${config.rateLimit.auth.max} req/${config.rateLimit.auth.windowMs / 1000}s`,
      api: `${config.rateLimit.api.max} req/${config.rateLimit.api.windowMs / 1000}s`,
    },
  });
});

// Routes de santé et monitoring
app.use(healthRouter);

// Routes proxy vers les microservices
app.use(proxyRouter);

// =============================================================================
// GESTION DES ERREURS
// =============================================================================

// 404 - Route non trouvée
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'not_found',
    message: `Route ${req.method} ${req.originalUrl} non trouvée`,
    suggestion: 'Consultez /docs pour la liste des endpoints disponibles',
  });
});

// Error handler global
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  logger.error('Unhandled error:', err);

  // Ne pas exposer les détails en production
  const response = {
    error: 'internal_server_error',
    message: config.isProduction
      ? 'Une erreur interne s\'est produite'
      : err.message,
    ...(config.isProduction ? {} : { stack: err.stack }),
  };

  res.status(500).json(response);
});

// =============================================================================
// DÉMARRAGE DU SERVEUR
// =============================================================================

const startServer = (): void => {
  app.listen(config.port, () => {
    logger.info('='.repeat(60));
    logger.info('⚡ VOLTGUARD API GATEWAY');
    logger.info('='.repeat(60));
    logger.info(`🚀 Serveur démarré sur le port ${config.port}`);
    logger.info(`📝 Environnement: ${config.nodeEnv}`);
    logger.info(`🔒 CORS origins: ${config.corsOrigins.join(', ')}`);
    logger.info(`📊 Log level: ${config.logLevel}`);
    logger.info('');
    logger.info('Services backend configurés:');
    Object.entries(config.services).forEach(([name, service]) => {
      if (service) {
        logger.info(`  → ${name}: ${service.url}`);
      }
    });
    logger.info('');
    logger.info(`📚 Documentation: http://localhost:${config.port}/docs`);
    logger.info(`❤️  Health check: http://localhost:${config.port}/health`);
    logger.info('='.repeat(60));
  });
};

// Gestion des signaux pour arrêt propre
process.on('SIGTERM', () => {
  logger.info('SIGTERM reçu. Arrêt en cours...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT reçu. Arrêt en cours...');
  process.exit(0);
});

// Démarrage
startServer();

export default app;

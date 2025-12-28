// =============================================================================
// VOLTGUARD API GATEWAY - Routes Proxy
// =============================================================================
//
// Configuration des proxies vers les microservices backend.
//
// ANALOGIE ÉLECTRICIEN:
// Comme un tableau de distribution avec les départs :
// - /api/auth/* → Service Auth (Java)
// - /api/analytics/* → Service Analytics (Python)
// - /api/reports/* → Service Reports (PHP) [futur]
//
// La gateway agit comme le TGBT (Tableau Général Basse Tension) :
// - Point d'entrée unique
// - Distribution vers les sous-tableaux
// - Protections centralisées
//
// =============================================================================

import { Router, Request, Response, NextFunction } from 'express';
import { createProxyMiddleware, Options } from 'http-proxy-middleware';
import config from '../config';
import logger, { logProxyError } from '../utils/logger';
import { authenticate, authorize } from '../middleware/auth';
import { authRateLimiter, apiRateLimiter } from '../middleware/security';

const router = Router();

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Crée les options de proxy pour un service.
 */
const createProxyOptions = (
  serviceName: string,
  targetUrl: string,
  pathRewrite?: Record<string, string>
): Options => ({
  target: targetUrl,
  changeOrigin: true,
  pathRewrite,
  timeout: config.defaultTimeout,
  proxyTimeout: config.defaultTimeout,

  // Logging
  logLevel: config.isProduction ? 'warn' : 'debug',
  logProvider: () => ({
    log: logger.info.bind(logger),
    debug: logger.debug.bind(logger),
    info: logger.info.bind(logger),
    warn: logger.warn.bind(logger),
    error: logger.error.bind(logger),
  }),

  // Gestion des erreurs
  onError: (err, req, res) => {
    logProxyError(serviceName, err, req.path);

    // Éviter d'envoyer si headers déjà envoyés
    if (!res.headersSent) {
      (res as Response).status(503).json({
        error: 'service_unavailable',
        message: `Le service ${serviceName} est temporairement indisponible`,
        service: serviceName,
      });
    }
  },

  // Modification des requêtes sortantes
  onProxyReq: (proxyReq, req) => {
    // Ajout de headers de traçabilité
    proxyReq.setHeader('X-Forwarded-By', 'voltguard-gateway');
    proxyReq.setHeader('X-Request-ID', req.headers['x-request-id'] || '');

    // Passage du user si authentifié (pour les services backend)
    if ((req as Request & { user?: unknown }).user) {
      proxyReq.setHeader(
        'X-User-Info',
        JSON.stringify((req as Request & { user?: unknown }).user)
      );
    }

    logger.debug(`→ Proxy [${serviceName}] ${req.method} ${req.path}`);
  },

  // Modification des réponses
  onProxyRes: (proxyRes, req) => {
    // Ajout de headers de traçabilité
    proxyRes.headers['X-Served-By'] = serviceName;

    logger.debug(
      `← Proxy [${serviceName}] ${req.method} ${req.path} → ${proxyRes.statusCode}`
    );
  },
});

// =============================================================================
// AUTH SERVICE PROXY
// =============================================================================
// Routes d'authentification - Service Java Spring Boot
// Supporte les préfixes /api/auth et /api/v1/auth

// Login et Register sont publics (pas d'authentification)
// Route /api/v1/auth/login (frontend) - Le service Auth utilise /api/v1/auth
router.use(
  '/api/v1/auth/login',
  authRateLimiter,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url)
  )
);

router.use(
  '/api/v1/auth/register',
  authRateLimiter,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url)
  )
);

router.use(
  '/api/v1/auth/refresh',
  apiRateLimiter,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url)
  )
);

// Autres routes /api/v1/auth nécessitent authentification
router.use(
  '/api/v1/auth',
  authenticate,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url)
  )
);

// Route /api/auth/login (legacy)
router.use(
  '/api/auth/login',
  authRateLimiter,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url, {
      '^/api/auth': '/api/auth',
    })
  )
);

router.use(
  '/api/auth/register',
  authRateLimiter,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url, {
      '^/api/auth': '/api/auth',
    })
  )
);

// Refresh token est public mais avec rate limiting
router.use(
  '/api/auth/refresh',
  apiRateLimiter,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url, {
      '^/api/auth': '/api/auth',
    })
  )
);

// Les autres routes auth nécessitent une authentification
router.use(
  '/api/auth',
  authenticate,
  createProxyMiddleware(
    createProxyOptions('auth-service', config.services.auth.url, {
      '^/api/auth': '/api/auth',
    })
  )
);

// =============================================================================
// ANALYTICS SERVICE PROXY
// =============================================================================
// Routes d'analyse - Service Python FastAPI

// Health check analytics (public pour monitoring)
router.use(
  '/api/analytics/health',
  createProxyMiddleware(
    createProxyOptions('analytics-service', config.services.analytics.url, {
      '^/api/analytics': '',
    })
  )
);

// Prédictions - nécessite authentification
router.use(
  '/api/analytics/predict',
  authenticate,
  apiRateLimiter,
  createProxyMiddleware(
    createProxyOptions('analytics-service', config.services.analytics.url, {
      '^/api/analytics': '',
    })
  )
);

// Détection d'anomalies - nécessite authentification + rôle OPERATOR minimum
router.use(
  '/api/analytics/anomaly',
  authenticate,
  authorize('OPERATOR', 'MANAGER', 'ADMIN'),
  apiRateLimiter,
  createProxyMiddleware(
    createProxyOptions('analytics-service', config.services.analytics.url, {
      '^/api/analytics': '',
    })
  )
);

// Simulation d'attaque - ADMIN uniquement
router.use(
  '/api/analytics/anomaly/simulate-attack',
  authenticate,
  authorize('ADMIN'),
  createProxyMiddleware(
    createProxyOptions('analytics-service', config.services.analytics.url, {
      '^/api/analytics': '',
    })
  )
);

// Autres routes analytics
router.use(
  '/api/analytics',
  authenticate,
  apiRateLimiter,
  createProxyMiddleware(
    createProxyOptions('analytics-service', config.services.analytics.url, {
      '^/api/analytics': '',
    })
  )
);

// =============================================================================
// FALLBACK - Route non trouvée
// =============================================================================

router.use('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    error: 'not_found',
    message: `Route ${req.method} ${req.originalUrl} non trouvée`,
    availableRoutes: [
      'POST /api/auth/login',
      'POST /api/auth/register',
      'POST /api/auth/refresh',
      'GET /api/auth/me',
      'POST /api/analytics/predict',
      'POST /api/analytics/anomaly/analyze',
      'GET /api/analytics/health',
    ],
  });
});

export default router;

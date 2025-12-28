// =============================================================================
// VOLTGUARD API GATEWAY - Middleware de Sécurité
// =============================================================================
//
// Couche de sécurité centralisée pour toutes les requêtes.
//
// ANALOGIE ÉLECTRICIEN:
// Comme les protections en tête d'installation :
// - Disjoncteur différentiel (détection des anomalies)
// - Parafoudre (protection contre les attaques)
// - Sectionneur (isolation en cas de problème)
//
// =============================================================================

import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import config from '../config';
import logger, { logSecurityEvent } from '../utils/logger';

// =============================================================================
// HELMET - Headers de sécurité HTTP
// =============================================================================
// Configure les headers HTTP pour prévenir les attaques courantes :
// - XSS, Clickjacking, MIME sniffing, etc.

export const helmetMiddleware = helmet({
  // Content Security Policy
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", ...config.corsOrigins],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      objectSrc: ["'none'"],
      mediaSrc: ["'none'"],
      frameSrc: ["'none'"],
    },
  },
  // Autres protections
  crossOriginEmbedderPolicy: false, // Désactivé pour permettre les images externes
  hsts: {
    maxAge: 31536000, // 1 an
    includeSubDomains: true,
    preload: true,
  },
});

// =============================================================================
// CORS - Cross-Origin Resource Sharing
// =============================================================================
// Contrôle quels domaines peuvent accéder à l'API

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Autorise les requêtes sans origin (Postman, curl, etc.)
    if (!origin) {
      return callback(null, true);
    }

    if (config.corsOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logSecurityEvent('CORS_BLOCKED', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  exposedHeaders: ['X-Request-ID', 'X-RateLimit-Remaining'],
  maxAge: 86400, // Preflight cache: 24h
});

// =============================================================================
// RATE LIMITING
// =============================================================================
// Protection contre les attaques DDoS et brute-force
// Analogie: Comme un disjoncteur qui coupe en cas de surintensité

// Rate limiter global
export const globalRateLimiter = rateLimit({
  windowMs: config.rateLimit.global.windowMs,
  max: config.rateLimit.global.max,
  message: {
    error: 'rate_limit_exceeded',
    message: config.rateLimit.global.message,
    retryAfter: Math.ceil(config.rateLimit.global.windowMs / 1000),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logSecurityEvent('RATE_LIMIT_GLOBAL', {
      ip: req.ip,
      path: req.path,
    });
    res.status(429).json({
      error: 'rate_limit_exceeded',
      message: config.rateLimit.global.message,
    });
  },
});

// Rate limiter pour l'authentification (plus strict)
export const authRateLimiter = rateLimit({
  windowMs: config.rateLimit.auth.windowMs,
  max: config.rateLimit.auth.max,
  message: {
    error: 'auth_rate_limit_exceeded',
    message: config.rateLimit.auth.message,
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  handler: (req, res) => {
    logSecurityEvent('RATE_LIMIT_AUTH', {
      ip: req.ip,
      path: req.path,
      username: req.body?.username || 'unknown',
    });
    res.status(429).json({
      error: 'auth_rate_limit_exceeded',
      message: config.rateLimit.auth.message,
    });
  },
});

// Rate limiter pour l'API
export const apiRateLimiter = rateLimit({
  windowMs: config.rateLimit.api.windowMs,
  max: config.rateLimit.api.max,
  message: {
    error: 'api_rate_limit_exceeded',
    message: config.rateLimit.api.message,
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Utilise le token JWT comme clé si disponible, sinon l'IP
    const token = req.headers.authorization?.split(' ')[1];
    return token || req.ip || 'unknown';
  },
});

// =============================================================================
// REQUEST ID
// =============================================================================
// Ajoute un ID unique à chaque requête pour le tracing

export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { v4: uuidv4 } = require('uuid');

  const requestId = (req.headers['x-request-id'] as string) || uuidv4();
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-ID', requestId);

  next();
};

// =============================================================================
// SECURITY HEADERS ADDITIONNELS
// =============================================================================

export const additionalSecurityHeaders = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Empêche la mise en cache des données sensibles
  if (req.path.startsWith('/api/auth')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
  }

  // Header personnalisé VoltGuard
  res.setHeader('X-Powered-By', 'VoltGuard Gateway');

  next();
};

// =============================================================================
// VALIDATION DES REQUÊTES SUSPECTES
// =============================================================================

export const suspiciousRequestDetector = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const suspiciousPatterns = [
    /(\.\.|\/\/)/,                    // Path traversal
    /<script/i,                        // XSS basique
    /union.*select/i,                  // SQL injection
    /javascript:/i,                    // JavaScript injection
    /on\w+\s*=/i,                      // Event handlers
  ];

  const fullUrl = req.originalUrl + JSON.stringify(req.body || {});

  for (const pattern of suspiciousPatterns) {
    if (pattern.test(fullUrl)) {
      logSecurityEvent('SUSPICIOUS_REQUEST', {
        ip: req.ip,
        path: req.path,
        pattern: pattern.toString(),
        userAgent: req.headers['user-agent'],
      });

      // En production, on pourrait bloquer. Ici on log seulement.
      logger.warn(`⚠️ Suspicious request detected from ${req.ip}: ${req.path}`);
      break;
    }
  }

  next();
};

// =============================================================================
// IP BLACKLIST (exemple simple)
// =============================================================================

const blacklistedIPs: Set<string> = new Set();

export const ipBlacklist = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const clientIP = req.ip || req.socket.remoteAddress || '';

  if (blacklistedIPs.has(clientIP)) {
    logSecurityEvent('IP_BLACKLISTED', { ip: clientIP });
    res.status(403).json({
      error: 'forbidden',
      message: 'Access denied',
    });
    return;
  }

  next();
};

// Fonction pour ajouter une IP à la blacklist (utilisable par d'autres modules)
export const addToBlacklist = (ip: string): void => {
  blacklistedIPs.add(ip);
  logSecurityEvent('IP_ADDED_TO_BLACKLIST', { ip });
};

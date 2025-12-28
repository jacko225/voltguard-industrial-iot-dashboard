// =============================================================================
// VOLTGUARD API GATEWAY - Configuration
// =============================================================================
//
// Configuration centralisée de la Gateway.
//
// ANALOGIE ÉLECTRICIEN:
// Comme le schéma unifilaire d'une installation :
// - Définit tous les départs (services)
// - Spécifie les protections (rate limits)
// - Documente les interconnexions
//
// =============================================================================

import dotenv from 'dotenv';

dotenv.config();

// =============================================================================
// INTERFACES
// =============================================================================

interface ServiceConfig {
  name: string;
  url: string;
  timeout: number;
  healthPath: string;
  circuitBreaker: {
    enabled: boolean;
    threshold: number;      // Nombre d'échecs avant ouverture
    resetTimeout: number;   // Temps avant tentative de fermeture (ms)
  };
}

interface RateLimitConfig {
  windowMs: number;
  max: number;
  message: string;
}

interface Config {
  // Serveur
  port: number;
  nodeEnv: string;
  isProduction: boolean;

  // Sécurité
  jwtSecret: string;
  corsOrigins: string[];

  // Rate Limiting
  rateLimit: {
    global: RateLimitConfig;
    auth: RateLimitConfig;
    api: RateLimitConfig;
  };

  // Services backend
  services: {
    auth: ServiceConfig;
    analytics: ServiceConfig;
    // Futurs services
    reports?: ServiceConfig;
  };

  // Logging
  logLevel: string;

  // Timeouts
  defaultTimeout: number;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const config: Config = {
  // ---------------------------------------------------------------------------
  // SERVEUR
  // ---------------------------------------------------------------------------
  port: parseInt(process.env.PORT || '8080', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',

  // ---------------------------------------------------------------------------
  // SÉCURITÉ
  // ---------------------------------------------------------------------------
  jwtSecret: process.env.JWT_SECRET || 'voltguard-dev-secret-change-in-production',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(','),

  // ---------------------------------------------------------------------------
  // RATE LIMITING
  // ---------------------------------------------------------------------------
  // Protection contre les attaques DDoS et brute force
  // Analogie: Comme un disjoncteur différentiel qui coupe en cas de surintensité
  rateLimit: {
    // Limite globale : 100 requêtes par minute
    global: {
      windowMs: 60 * 1000,
      max: 100,
      message: 'Trop de requêtes. Veuillez patienter avant de réessayer.',
    },
    // Limite auth : 10 tentatives par minute (anti brute-force)
    auth: {
      windowMs: 60 * 1000,
      max: 10,
      message: 'Trop de tentatives de connexion. Compte temporairement bloqué.',
    },
    // Limite API : 60 requêtes par minute
    api: {
      windowMs: 60 * 1000,
      max: 60,
      message: 'Quota API dépassé. Veuillez réduire la fréquence des requêtes.',
    },
  },

  // ---------------------------------------------------------------------------
  // SERVICES BACKEND
  // ---------------------------------------------------------------------------
  // Configuration des microservices derrière la gateway
  // Analogie: Comme les départs d'un tableau électrique
  services: {
    auth: {
      name: 'auth-service',
      url: process.env.AUTH_SERVICE_URL || 'http://localhost:8081',
      timeout: 5000,
      healthPath: '/actuator/health',
      circuitBreaker: {
        enabled: true,
        threshold: 5,       // 5 échecs consécutifs
        resetTimeout: 30000, // Réessai après 30 secondes
      },
    },
    analytics: {
      name: 'analytics-service',
      url: process.env.ANALYTICS_SERVICE_URL || 'http://localhost:5000',
      timeout: 10000,
      healthPath: '/health',
      circuitBreaker: {
        enabled: true,
        threshold: 5,
        resetTimeout: 30000,
      },
    },
  },

  // ---------------------------------------------------------------------------
  // LOGGING
  // ---------------------------------------------------------------------------
  logLevel: process.env.LOG_LEVEL || 'info',

  // ---------------------------------------------------------------------------
  // TIMEOUTS
  // ---------------------------------------------------------------------------
  defaultTimeout: parseInt(process.env.DEFAULT_TIMEOUT || '30000', 10),
};

// Validation de la configuration en production
if (config.isProduction) {
  if (config.jwtSecret === 'voltguard-dev-secret-change-in-production') {
    throw new Error('JWT_SECRET must be set in production!');
  }
}

export default config;
export type { ServiceConfig, RateLimitConfig, Config };

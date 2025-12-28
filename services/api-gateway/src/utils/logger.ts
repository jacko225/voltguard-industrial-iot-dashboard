// =============================================================================
// VOLTGUARD API GATEWAY - Logger
// =============================================================================
//
// Système de logging centralisé avec Winston.
//
// ANALOGIE ÉLECTRICIEN:
// Comme le journal de bord d'une installation :
// - Trace toutes les opérations
// - Enregistre les anomalies
// - Permet l'analyse post-incident
//
// SÉCURITÉ:
// Les logs sont essentiels pour :
// - Détection d'intrusion (SIEM)
// - Forensics post-incident
// - Audit de conformité
//
// =============================================================================

import winston from 'winston';
import config from '../config';

// Format personnalisé pour les logs
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ level, message, timestamp, ...metadata }) => {
    let log = `${timestamp} [${level.toUpperCase().padEnd(5)}] ${message}`;

    // Ajout des métadonnées si présentes
    if (Object.keys(metadata).length > 0) {
      log += ` ${JSON.stringify(metadata)}`;
    }

    return log;
  })
);

// Format JSON pour la production (facilite l'ingestion par ELK/Splunk)
const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Création du logger
const logger = winston.createLogger({
  level: config.logLevel,
  format: config.isProduction ? jsonFormat : logFormat,
  defaultMeta: {
    service: 'api-gateway',
    version: '1.0.0',
  },
  transports: [
    // Console (toujours actif)
    new winston.transports.Console({
      format: config.isProduction
        ? jsonFormat
        : winston.format.combine(winston.format.colorize(), logFormat),
    }),
  ],
});

// En production, on pourrait ajouter des transports supplémentaires
// - Fichier rotatif
// - Elasticsearch
// - Syslog pour le SIEM

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Log une requête HTTP entrante.
 */
export const logRequest = (
  method: string,
  path: string,
  ip: string,
  userAgent?: string
): void => {
  logger.info(`→ ${method} ${path}`, {
    type: 'request',
    ip,
    userAgent: userAgent?.substring(0, 100), // Tronqué pour éviter les abus
  });
};

/**
 * Log une réponse HTTP sortante.
 */
export const logResponse = (
  method: string,
  path: string,
  statusCode: number,
  duration: number
): void => {
  const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';

  logger.log(level, `← ${method} ${path} ${statusCode} (${duration}ms)`, {
    type: 'response',
    statusCode,
    duration,
  });
};

/**
 * Log un événement de sécurité.
 * Ces logs sont critiques pour le SIEM.
 */
export const logSecurityEvent = (
  event: string,
  details: Record<string, unknown>
): void => {
  logger.warn(`🔒 SECURITY: ${event}`, {
    type: 'security',
    ...details,
  });
};

/**
 * Log un événement Circuit Breaker.
 */
export const logCircuitBreaker = (
  service: string,
  state: 'open' | 'half-open' | 'closed',
  reason?: string
): void => {
  const emoji = state === 'open' ? '🔴' : state === 'half-open' ? '🟡' : '🟢';

  logger.warn(`${emoji} Circuit Breaker [${service}]: ${state.toUpperCase()}`, {
    type: 'circuit-breaker',
    service,
    state,
    reason,
  });
};

/**
 * Log une erreur de proxy.
 */
export const logProxyError = (
  service: string,
  error: Error,
  path: string
): void => {
  logger.error(`Proxy error [${service}] ${path}: ${error.message}`, {
    type: 'proxy-error',
    service,
    path,
    stack: error.stack,
  });
};

export default logger;

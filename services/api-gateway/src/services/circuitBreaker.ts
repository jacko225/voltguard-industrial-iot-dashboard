// =============================================================================
// VOLTGUARD API GATEWAY - Circuit Breaker
// =============================================================================
//
// Pattern Circuit Breaker pour la résilience des microservices.
//
// ANALOGIE ÉLECTRICIEN:
// Exactement comme un disjoncteur magnéto-thermique :
//
// États:
// - CLOSED (Fermé) : Courant normal, tout fonctionne ✓
// - OPEN (Ouvert) : Défaut détecté, circuit coupé ✗
// - HALF-OPEN (Test) : Tentative de réenclenchement...
//
// Avantages:
// - Évite la propagation des pannes (effet cascade)
// - Protège les services surchargés
// - Permet une récupération automatique
//
// =============================================================================

import CircuitBreaker from 'opossum';
import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import config, { ServiceConfig } from '../config';
import logger, { logCircuitBreaker, logProxyError } from '../utils/logger';

// =============================================================================
// TYPES
// =============================================================================

interface CircuitBreakerOptions {
  timeout: number;
  errorThresholdPercentage: number;
  resetTimeout: number;
  volumeThreshold: number;
}

interface ServiceCircuitBreaker {
  breaker: CircuitBreaker<[AxiosRequestConfig], AxiosResponse>;
  config: ServiceConfig;
}

// =============================================================================
// CIRCUIT BREAKER FACTORY
// =============================================================================

// Map des circuit breakers par service
const circuitBreakers: Map<string, ServiceCircuitBreaker> = new Map();

/**
 * Crée ou récupère un circuit breaker pour un service.
 */
export const getCircuitBreaker = (
  serviceName: string,
  serviceConfig: ServiceConfig
): CircuitBreaker<[AxiosRequestConfig], AxiosResponse> => {
  // Vérifie si le circuit breaker existe déjà
  const existing = circuitBreakers.get(serviceName);
  if (existing) {
    return existing.breaker;
  }

  // Options du circuit breaker
  const options: CircuitBreakerOptions = {
    timeout: serviceConfig.timeout,
    errorThresholdPercentage: 50,  // 50% d'erreurs = ouverture
    resetTimeout: serviceConfig.circuitBreaker.resetTimeout,
    volumeThreshold: serviceConfig.circuitBreaker.threshold,
  };

  // Fonction protégée : appel HTTP via Axios
  const protectedFunction = async (
    requestConfig: AxiosRequestConfig
  ): Promise<AxiosResponse> => {
    return axios(requestConfig);
  };

  // Création du circuit breaker
  const breaker = new CircuitBreaker(protectedFunction, options);

  // ==========================================================================
  // EVENT HANDLERS
  // ==========================================================================

  // Le disjoncteur s'ouvre (défaut détecté)
  breaker.on('open', () => {
    logCircuitBreaker(serviceName, 'open', 'Trop d\'erreurs consécutives');
    logger.error(`🔴 Circuit OUVERT pour ${serviceName} - Service isolé`);
  });

  // Le disjoncteur passe en mode test
  breaker.on('halfOpen', () => {
    logCircuitBreaker(serviceName, 'half-open', 'Tentative de réenclenchement');
    logger.warn(`🟡 Circuit HALF-OPEN pour ${serviceName} - Test en cours...`);
  });

  // Le disjoncteur se referme (service OK)
  breaker.on('close', () => {
    logCircuitBreaker(serviceName, 'closed', 'Service rétabli');
    logger.info(`🟢 Circuit FERMÉ pour ${serviceName} - Service opérationnel`);
  });

  // Requête rejetée car circuit ouvert
  breaker.on('reject', () => {
    logger.warn(`⚡ Requête rejetée [${serviceName}] - Circuit ouvert`);
  });

  // Timeout de la requête
  breaker.on('timeout', () => {
    logger.warn(`⏱️ Timeout [${serviceName}] - ${serviceConfig.timeout}ms`);
  });

  // Fallback exécuté
  breaker.on('fallback', (result: unknown) => {
    logger.info(`🔄 Fallback [${serviceName}] exécuté`);
  });

  // Succès
  breaker.on('success', () => {
    logger.debug(`✓ [${serviceName}] OK`);
  });

  // Échec
  breaker.on('failure', (error: Error) => {
    logger.error(`✗ [${serviceName}] Échec: ${error.message}`);
  });

  // Stockage du circuit breaker
  circuitBreakers.set(serviceName, {
    breaker,
    config: serviceConfig,
  });

  logger.info(`Circuit Breaker créé pour ${serviceName}`);

  return breaker;
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Effectue une requête HTTP protégée par un circuit breaker.
 */
export const protectedRequest = async <T = unknown>(
  serviceName: string,
  serviceConfig: ServiceConfig,
  requestConfig: AxiosRequestConfig
): Promise<T> => {
  const breaker = getCircuitBreaker(serviceName, serviceConfig);

  try {
    const response = await breaker.fire({
      ...requestConfig,
      baseURL: serviceConfig.url,
      timeout: serviceConfig.timeout,
    });

    return response.data as T;
  } catch (error) {
    // Erreur du circuit breaker (circuit ouvert)
    if ((error as Error).message === 'Breaker is open') {
      throw new ServiceUnavailableError(
        serviceName,
        'Service temporairement indisponible (circuit ouvert)'
      );
    }

    // Erreur de timeout
    if ((error as Error).message.includes('ETIMEDOUT')) {
      throw new ServiceTimeoutError(serviceName);
    }

    throw error;
  }
};

/**
 * Retourne le statut de tous les circuit breakers.
 */
export const getCircuitBreakerStatus = (): Record<
  string,
  { state: string; stats: unknown }
> => {
  const status: Record<string, { state: string; stats: unknown }> = {};

  circuitBreakers.forEach((cb, name) => {
    status[name] = {
      state: cb.breaker.opened ? 'OPEN' : cb.breaker.halfOpen ? 'HALF-OPEN' : 'CLOSED',
      stats: cb.breaker.stats,
    };
  });

  return status;
};

/**
 * Force l'ouverture d'un circuit breaker (pour tests/maintenance).
 */
export const forceOpen = (serviceName: string): boolean => {
  const cb = circuitBreakers.get(serviceName);
  if (cb) {
    cb.breaker.open();
    logger.warn(`Circuit ${serviceName} forcé en position OUVERTE`);
    return true;
  }
  return false;
};

/**
 * Force la fermeture d'un circuit breaker.
 */
export const forceClose = (serviceName: string): boolean => {
  const cb = circuitBreakers.get(serviceName);
  if (cb) {
    cb.breaker.close();
    logger.info(`Circuit ${serviceName} forcé en position FERMÉE`);
    return true;
  }
  return false;
};

// =============================================================================
// CUSTOM ERRORS
// =============================================================================

export class ServiceUnavailableError extends Error {
  public readonly serviceName: string;
  public readonly statusCode = 503;

  constructor(serviceName: string, message?: string) {
    super(message || `Service ${serviceName} indisponible`);
    this.name = 'ServiceUnavailableError';
    this.serviceName = serviceName;
  }
}

export class ServiceTimeoutError extends Error {
  public readonly serviceName: string;
  public readonly statusCode = 504;

  constructor(serviceName: string) {
    super(`Timeout lors de l'appel à ${serviceName}`);
    this.name = 'ServiceTimeoutError';
    this.serviceName = serviceName;
  }
}

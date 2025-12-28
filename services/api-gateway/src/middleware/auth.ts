// =============================================================================
// VOLTGUARD API GATEWAY - Middleware d'Authentification
// =============================================================================
//
// Validation des tokens JWT pour les routes protégées.
//
// ANALOGIE ÉLECTRICIEN:
// Comme le contrôle d'accès à un local technique :
// - Badge (token JWT) = preuve d'identité
// - Niveau d'habilitation (roles) = droits d'accès
// - Expiration = validité temporaire du badge
//
// =============================================================================

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config';
import logger, { logSecurityEvent } from '../utils/logger';

// =============================================================================
// INTERFACES
// =============================================================================

interface JwtPayload {
  sub: string;          // Subject (user ID)
  email: string;
  roles: string[];
  iat: number;          // Issued at
  exp: number;          // Expiration
}

// Extension du type Request pour inclure l'utilisateur
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

// =============================================================================
// MIDDLEWARE D'AUTHENTIFICATION
// =============================================================================

/**
 * Vérifie la présence et la validité du token JWT.
 * Bloque les requêtes non authentifiées.
 */
export const authenticate = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      logSecurityEvent('AUTH_MISSING_TOKEN', {
        ip: req.ip,
        path: req.path,
      });

      res.status(401).json({
        error: 'unauthorized',
        message: 'Token d\'authentification requis',
      });
      return;
    }

    // Format attendu: "Bearer <token>"
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      res.status(401).json({
        error: 'unauthorized',
        message: 'Format de token invalide. Utilisez: Bearer <token>',
      });
      return;
    }

    const token = parts[1];

    // Vérification du token
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;

    // Vérification de l'expiration (normalement gérée par jwt.verify)
    if (decoded.exp && Date.now() >= decoded.exp * 1000) {
      logSecurityEvent('AUTH_TOKEN_EXPIRED', {
        ip: req.ip,
        userId: decoded.sub,
      });

      res.status(401).json({
        error: 'token_expired',
        message: 'Token expiré. Veuillez vous reconnecter.',
      });
      return;
    }

    // Ajout de l'utilisateur à la requête
    req.user = decoded;

    logger.debug(`Auth OK: ${decoded.email} (${decoded.roles.join(', ')})`);

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      logSecurityEvent('AUTH_INVALID_TOKEN', {
        ip: req.ip,
        path: req.path,
        error: error.message,
      });

      res.status(401).json({
        error: 'invalid_token',
        message: 'Token invalide',
      });
      return;
    }

    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        error: 'token_expired',
        message: 'Token expiré. Veuillez vous reconnecter.',
      });
      return;
    }

    logger.error('Auth middleware error:', error);
    res.status(500).json({
      error: 'internal_error',
      message: 'Erreur lors de la vérification du token',
    });
  }
};

/**
 * Middleware optionnel : authentifie si token présent, sinon continue.
 * Utile pour les routes mixtes (contenu différent selon connexion).
 */
export const optionalAuth = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    // Pas de token, on continue sans user
    next();
    return;
  }

  // Token présent, on tente l'authentification
  authenticate(req, res, next);
};

// =============================================================================
// MIDDLEWARE D'AUTORISATION (RBAC)
// =============================================================================

/**
 * Vérifie que l'utilisateur possède au moins un des rôles requis.
 *
 * Mapping des rôles VoltGuard vers les habilitations électriques :
 * - VIEWER : B0 (non-électricien)
 * - OPERATOR : B1 (exécutant)
 * - MANAGER : BR (chargé d'intervention)
 * - ADMIN : BC (chargé de consignation)
 */
export const authorize = (...allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'unauthorized',
        message: 'Authentification requise',
      });
      return;
    }

    const userRoles = req.user.roles || [];

    // ADMIN a tous les droits (comme le BC qui peut tout consigner)
    if (userRoles.includes('ADMIN')) {
      next();
      return;
    }

    // Vérifie si l'utilisateur a au moins un des rôles autorisés
    const hasRole = allowedRoles.some((role) => userRoles.includes(role));

    if (!hasRole) {
      logSecurityEvent('AUTH_FORBIDDEN', {
        userId: req.user.sub,
        email: req.user.email,
        userRoles,
        requiredRoles: allowedRoles,
        path: req.path,
      });

      res.status(403).json({
        error: 'forbidden',
        message: 'Vous n\'avez pas les droits nécessaires pour cette action',
        required: allowedRoles,
        current: userRoles,
      });
      return;
    }

    next();
  };
};

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Extrait le token du header Authorization.
 */
export const extractToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.split(' ')[1];
};

/**
 * Décode un token sans le vérifier (utile pour debug).
 */
export const decodeToken = (token: string): JwtPayload | null => {
  try {
    return jwt.decode(token) as JwtPayload;
  } catch {
    return null;
  }
};

// =============================================================================
// VOLTGUARD API GATEWAY - Middleware Index
// =============================================================================

export {
  helmetMiddleware,
  corsMiddleware,
  globalRateLimiter,
  authRateLimiter,
  apiRateLimiter,
  requestIdMiddleware,
  additionalSecurityHeaders,
  suspiciousRequestDetector,
  ipBlacklist,
  addToBlacklist,
} from './security';

export {
  authenticate,
  optionalAuth,
  authorize,
  extractToken,
  decodeToken,
} from './auth';

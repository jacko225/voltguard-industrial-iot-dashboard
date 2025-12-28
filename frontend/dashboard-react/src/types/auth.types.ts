/**
 * Types pour l'authentification VoltGuard
 *
 * Ces types correspondent exactement aux DTOs du backend Java
 * pour garantir la cohérence frontend/backend.
 */

// =============================================================================
// USER & ROLES
// =============================================================================

/**
 * Rôles disponibles dans VoltGuard
 * Correspondance avec les habilitations électriques
 */
export type UserRole =
  | 'ROLE_ADMIN'    // BC - Chargé de consignation
  | 'ROLE_MANAGER'  // BR - Chargé d'intervention
  | 'ROLE_OPERATOR' // B2V - Chargé de travaux
  | 'ROLE_VIEWER';  // B0 - Non électricien

export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  roles: UserRole[];
}

// =============================================================================
// AUTH REQUESTS
// =============================================================================

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: UserRole;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

// =============================================================================
// AUTH RESPONSES
// =============================================================================

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface AuthError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  errors?: Record<string, string>;
}

// =============================================================================
// AUTH STATE
// =============================================================================

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface AuthContextType extends AuthState {
  login: (credentials: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => void;
  refreshAccessToken: () => Promise<void>;
  clearError: () => void;
  hasRole: (role: UserRole) => boolean;
  hasAnyRole: (roles: UserRole[]) => boolean;
}

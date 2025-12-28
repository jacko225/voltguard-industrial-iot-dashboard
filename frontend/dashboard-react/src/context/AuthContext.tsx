import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authService } from '@/services/auth.service';
import { tokenService } from '@/services/api.client';
import type { AuthContextType, AuthState, LoginRequest, RegisterRequest, UserRole } from '@/types';

/**
 * Contexte d'authentification React
 *
 * Fournit l'état d'authentification et les méthodes associées
 * à tous les composants enfants.
 *
 * Analogie Électricien:
 * C'est le "tableau de distribution" de l'authentification:
 * - Centralise l'état (qui est connecté, avec quels droits)
 * - Distribue les informations aux composants enfants
 * - Protège l'accès aux zones sensibles
 */

// État initial
const initialState: AuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
};

// Création du contexte
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// =============================================================================
// PROVIDER
// =============================================================================

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [state, setState] = useState<AuthState>(initialState);

  // =========================================================================
  // INITIALISATION - Vérifie si un token existe au chargement
  // =========================================================================

  useEffect(() => {
    const initAuth = async () => {
      const token = tokenService.getAccessToken();

      if (token) {
        try {
          const user = await authService.getCurrentUser();
          setState({
            user,
            accessToken: token,
            refreshToken: tokenService.getRefreshToken(),
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch {
          // Token invalide ou expiré
          tokenService.clearTokens();
          setState({ ...initialState, isLoading: false });
        }
      } else {
        setState({ ...initialState, isLoading: false });
      }
    };

    initAuth();
  }, []);

  // =========================================================================
  // ACTIONS
  // =========================================================================

  const login = useCallback(async (credentials: LoginRequest) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await authService.login(credentials);

      setState({
        user: response.user,
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      const message = error.response?.data?.message || 'Erreur de connexion';
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: message,
      }));
      throw error;
    }
  }, []);

  const register = useCallback(async (data: RegisterRequest) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await authService.register(data);

      setState({
        user: response.user,
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      const message = error.response?.data?.message || "Erreur d'inscription";
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: message,
      }));
      throw error;
    }
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setState({ ...initialState, isLoading: false });
  }, []);

  const refreshAccessToken = useCallback(async () => {
    try {
      const response = await authService.refreshToken();
      setState((prev) => ({
        ...prev,
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
      }));
    } catch {
      logout();
    }
  }, [logout]);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  // =========================================================================
  // HELPERS RBAC
  // =========================================================================

  const hasRole = useCallback(
    (role: UserRole): boolean => {
      return state.user?.roles.includes(role) ?? false;
    },
    [state.user]
  );

  const hasAnyRole = useCallback(
    (roles: UserRole[]): boolean => {
      return roles.some((role) => state.user?.roles.includes(role));
    },
    [state.user]
  );

  // =========================================================================
  // CONTEXT VALUE
  // =========================================================================

  const value: AuthContextType = {
    ...state,
    login,
    register,
    logout,
    refreshAccessToken,
    clearError,
    hasRole,
    hasAnyRole,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// =============================================================================
// HOOK
// =============================================================================

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
};

export default AuthContext;

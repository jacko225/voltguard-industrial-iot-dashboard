import apiClient, { tokenService } from './api.client';
import type { AuthResponse, LoginRequest, RegisterRequest, User } from '@/types';

/**
 * Service d'authentification
 *
 * Encapsule les appels API vers le backend Java Auth Service.
 * Gère le stockage des tokens et les informations utilisateur.
 */

const AUTH_BASE = '/api/v1/auth';

export const authService = {
  /**
   * Connexion utilisateur
   */
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(`${AUTH_BASE}/login`, credentials);

    // Stocke les tokens
    tokenService.setTokens(response.data.access_token, response.data.refresh_token);

    return response.data;
  },

  /**
   * Inscription utilisateur
   */
  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(`${AUTH_BASE}/register`, data);

    // Stocke les tokens
    tokenService.setTokens(response.data.access_token, response.data.refresh_token);

    return response.data;
  },

  /**
   * Déconnexion
   */
  logout(): void {
    tokenService.clearTokens();
  },

  /**
   * Récupère l'utilisateur courant
   */
  async getCurrentUser(): Promise<User> {
    const response = await apiClient.get<User>(`${AUTH_BASE}/me`);
    return response.data;
  },

  /**
   * Rafraîchit le token d'accès
   */
  async refreshToken(): Promise<AuthResponse> {
    const refreshToken = tokenService.getRefreshToken();

    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await apiClient.post<AuthResponse>(`${AUTH_BASE}/refresh`, {
      refreshToken,
    });

    tokenService.setTokens(response.data.access_token, response.data.refresh_token);

    return response.data;
  },

  /**
   * Vérifie si l'utilisateur est authentifié
   */
  isAuthenticated(): boolean {
    return tokenService.isAuthenticated();
  },
};

export default authService;

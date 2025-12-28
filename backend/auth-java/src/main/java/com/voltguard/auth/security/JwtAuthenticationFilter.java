package com.voltguard.auth.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Filtre d'authentification JWT
 *
 * Ce filtre intercepte CHAQUE requête HTTP pour vérifier le token JWT.
 *
 * Analogie Électricien:
 * Comme un "disjoncteur de contrôle d'accès" à l'entrée d'un bâtiment:
 * - Vérifie le badge (token) de chaque personne (requête)
 * - Si badge valide → laisse passer
 * - Si badge invalide/expiré → bloque l'accès
 *
 * Flow:
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │                        REQUÊTE HTTP                                 │
 * │                             │                                       │
 * │                             ▼                                       │
 * │  ┌─────────────────────────────────────────────────────────────┐   │
 * │  │             JwtAuthenticationFilter                          │   │
 * │  │  1. Extrait le header "Authorization: Bearer <token>"        │   │
 * │  │  2. Valide le token (signature + expiration)                 │   │
 * │  │  3. Charge le UserDetails depuis la BDD                      │   │
 * │  │  4. Configure le SecurityContext                             │   │
 * │  └─────────────────────────────────────────────────────────────┘   │
 * │                             │                                       │
 * │                             ▼                                       │
 * │                   Controller / Service                              │
 * └─────────────────────────────────────────────────────────────────────┘
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;

    private static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        // 1. Extrait le header Authorization
        final String authHeader = request.getHeader(AUTHORIZATION_HEADER);

        // Pas de header ou pas de Bearer → passe au filtre suivant
        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            filterChain.doFilter(request, response);
            return;
        }

        // 2. Extrait le token (après "Bearer ")
        final String jwt = authHeader.substring(BEARER_PREFIX.length());

        try {
            // 3. Extrait le username du token
            final String userEmail = jwtService.extractUsername(jwt);

            // 4. Si username valide et pas encore authentifié
            if (userEmail != null && SecurityContextHolder.getContext().getAuthentication() == null) {

                // 5. Charge les détails de l'utilisateur depuis la BDD
                UserDetails userDetails = this.userDetailsService.loadUserByUsername(userEmail);

                // 6. Valide le token
                if (jwtService.isTokenValid(jwt, userDetails)) {

                    // 7. Crée l'objet d'authentification
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails,
                            null, // Pas de credentials (déjà vérifié via JWT)
                            userDetails.getAuthorities()
                    );

                    // 8. Ajoute les détails de la requête
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                    // 9. Configure le SecurityContext
                    SecurityContextHolder.getContext().setAuthentication(authToken);

                    log.debug("Utilisateur authentifié: {} avec rôles: {}",
                            userEmail, userDetails.getAuthorities());
                }
            }
        } catch (Exception e) {
            // En cas d'erreur, on log mais on ne bloque pas la chaîne
            // Le SecurityContext restera vide → 401 automatique pour les endpoints protégés
            log.error("Erreur lors de la validation du token JWT: {}", e.getMessage());
        }

        // 10. Continue la chaîne de filtres
        filterChain.doFilter(request, response);
    }

    /**
     * Exclut certains paths du filtre JWT (optimisation)
     */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return path.startsWith("/api/v1/auth/")
                || path.startsWith("/actuator/")
                || path.startsWith("/swagger-ui")
                || path.startsWith("/v3/api-docs");
    }
}

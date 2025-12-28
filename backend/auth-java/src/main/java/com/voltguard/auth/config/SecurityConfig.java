package com.voltguard.auth.config;

import com.voltguard.auth.security.JwtAuthenticationFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Configuration Spring Security 6
 *
 * Cette classe configure toute la sécurité de l'application:
 * - Authentification stateless via JWT
 * - BCrypt pour le hachage des mots de passe
 * - CORS pour les appels cross-origin
 * - Protection CSRF désactivée (stateless)
 *
 * Analogie Électricien:
 * Comme le "tableau général de contrôle d'accès" (TGBT sécurité):
 * - Définit qui peut accéder à quoi
 * - Configure les protections (disjoncteurs = filtres)
 * - Centralise la politique de sécurité
 *
 * Architecture de sécurité:
 * ┌────────────────────────────────────────────────────────────────┐
 * │                    SPRING SECURITY FILTER CHAIN                │
 * │                                                                │
 * │  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐ │
 * │  │ CORS Filter  │ → │ JWT Filter   │ → │ Authorization    │ │
 * │  │              │    │              │    │ Filter           │ │
 * │  └──────────────┘    └──────────────┘    └──────────────────┘ │
 * │                                                                │
 * │  Endpoints publics:         Endpoints protégés:               │
 * │  - /api/v1/auth/**          - /api/v1/users/** (ADMIN)        │
 * │  - /actuator/health         - /api/v1/dashboard/** (AUTH)     │
 * │  - /swagger-ui/**           - etc.                            │
 * └────────────────────────────────────────────────────────────────┘
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity // Active @PreAuthorize, @Secured, etc.
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;
    private final UserDetailsService userDetailsService;

    /**
     * Configuration de la chaîne de filtres de sécurité
     */
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            // Désactive CSRF (pas nécessaire en stateless/JWT)
            .csrf(AbstractHttpConfigurer::disable)

            // Configure CORS
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))

            // Configure les autorisations
            .authorizeHttpRequests(auth -> auth
                // Endpoints publics (authentification)
                .requestMatchers(
                    "/api/v1/auth/**",
                    "/api/v1/auth/login",
                    "/api/v1/auth/register",
                    "/api/v1/auth/refresh"
                ).permitAll()

                // Actuator (health checks pour Kubernetes)
                .requestMatchers(
                    "/actuator/health",
                    "/actuator/health/**",
                    "/actuator/info",
                    "/actuator/prometheus"
                ).permitAll()

                // Documentation API (Swagger)
                .requestMatchers(
                    "/swagger-ui/**",
                    "/swagger-ui.html",
                    "/v3/api-docs/**",
                    "/swagger-resources/**"
                ).permitAll()

                // Endpoints admin - réservés aux ADMIN
                .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/v1/users/**").hasRole("ADMIN")

                // Endpoints manager - ADMIN et MANAGER
                .requestMatchers("/api/v1/config/**").hasAnyRole("ADMIN", "MANAGER")

                // Tout le reste nécessite une authentification
                .anyRequest().authenticated()
            )

            // Mode stateless (pas de session HTTP)
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
            )

            // Configure le provider d'authentification
            .authenticationProvider(authenticationProvider())

            // Ajoute le filtre JWT AVANT le filtre standard
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    /**
     * Configuration CORS
     * Permet les appels depuis le dashboard React et l'admin Vue.js
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        // Origines autorisées
        configuration.setAllowedOrigins(Arrays.asList(
            "http://localhost:3000",      // Dashboard React (dev)
            "http://localhost:8080",      // Admin Vue.js (dev)
            "https://dashboard.voltguard.io",
            "https://admin.voltguard.io"
        ));

        // Méthodes HTTP autorisées
        configuration.setAllowedMethods(Arrays.asList(
            "GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"
        ));

        // Headers autorisés
        configuration.setAllowedHeaders(Arrays.asList(
            "Authorization",
            "Content-Type",
            "X-Requested-With",
            "Accept",
            "Origin",
            "Access-Control-Request-Method",
            "Access-Control-Request-Headers"
        ));

        // Headers exposés dans la réponse
        configuration.setExposedHeaders(List.of("Authorization"));

        // Autorise les credentials (cookies, auth headers)
        configuration.setAllowCredentials(true);

        // Durée de cache du preflight
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    /**
     * Provider d'authentification
     * Utilise DaoAuthenticationProvider avec BCrypt
     */
    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        authProvider.setUserDetailsService(userDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    /**
     * AuthenticationManager (utilisé par le AuthController)
     */
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    /**
     * Encodeur de mot de passe BCrypt
     *
     * BCrypt est l'algorithme recommandé car:
     * - Salage automatique (chaque hash est unique)
     * - Coût configurable (ralentit les attaques brute-force)
     * - Résistant aux rainbow tables
     *
     * Strength = 12 → ~250ms par hash (bon compromis sécurité/performance)
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }
}

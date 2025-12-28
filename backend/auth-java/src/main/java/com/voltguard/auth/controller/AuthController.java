package com.voltguard.auth.controller;

import com.voltguard.auth.dto.*;
import com.voltguard.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

/**
 * Controller d'authentification - Points d'entrée REST API
 *
 * Endpoints:
 * - POST /api/v1/auth/register  → Inscription
 * - POST /api/v1/auth/login     → Connexion
 * - POST /api/v1/auth/refresh   → Rafraîchir le token
 * - GET  /api/v1/auth/me        → Infos utilisateur courant
 *
 * Tous les endpoints sont documentés avec OpenAPI/Swagger.
 *
 * Analogie Électricien:
 * Ce controller est le "guichet d'accueil" du site:
 * - register = Création d'un nouveau badge
 * - login = Validation du badge à l'entrée
 * - refresh = Renouvellement du badge avant expiration
 * - me = Consultation de ses propres habilitations
 */
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Authentication", description = "Endpoints d'authentification et gestion des tokens JWT")
public class AuthController {

    private final AuthService authService;

    /**
     * Inscription d'un nouvel utilisateur
     */
    @PostMapping("/register")
    @Operation(
            summary = "Inscription",
            description = "Crée un nouveau compte utilisateur et retourne les tokens JWT"
    )
    @ApiResponses({
            @ApiResponse(
                    responseCode = "201",
                    description = "Utilisateur créé avec succès",
                    content = @Content(schema = @Schema(implementation = AuthResponse.class))
            ),
            @ApiResponse(
                    responseCode = "400",
                    description = "Données invalides"
            ),
            @ApiResponse(
                    responseCode = "409",
                    description = "Email déjà utilisé"
            )
    })
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        log.info("POST /api/v1/auth/register - email: {}", request.getEmail());
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * Connexion d'un utilisateur existant
     */
    @PostMapping("/login")
    @Operation(
            summary = "Connexion",
            description = "Authentifie un utilisateur et retourne les tokens JWT"
    )
    @ApiResponses({
            @ApiResponse(
                    responseCode = "200",
                    description = "Connexion réussie",
                    content = @Content(schema = @Schema(implementation = AuthResponse.class))
            ),
            @ApiResponse(
                    responseCode = "401",
                    description = "Identifiants invalides"
            ),
            @ApiResponse(
                    responseCode = "403",
                    description = "Compte désactivé ou verrouillé"
            )
    })
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody AuthRequest request) {
        log.info("POST /api/v1/auth/login - email: {}", request.getEmail());
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    /**
     * Rafraîchissement du token d'accès
     */
    @PostMapping("/refresh")
    @Operation(
            summary = "Rafraîchir le token",
            description = "Utilise le refresh token pour obtenir un nouveau access token"
    )
    @ApiResponses({
            @ApiResponse(
                    responseCode = "200",
                    description = "Token rafraîchi avec succès",
                    content = @Content(schema = @Schema(implementation = AuthResponse.class))
            ),
            @ApiResponse(
                    responseCode = "401",
                    description = "Refresh token invalide ou expiré"
            )
    })
    public ResponseEntity<AuthResponse> refreshToken(@Valid @RequestBody RefreshTokenRequest request) {
        log.info("POST /api/v1/auth/refresh");
        AuthResponse response = authService.refreshToken(request);
        return ResponseEntity.ok(response);
    }

    /**
     * Récupère les informations de l'utilisateur connecté
     */
    @GetMapping("/me")
    @Operation(
            summary = "Utilisateur courant",
            description = "Retourne les informations de l'utilisateur authentifié"
    )
    @ApiResponses({
            @ApiResponse(
                    responseCode = "200",
                    description = "Informations utilisateur",
                    content = @Content(schema = @Schema(implementation = AuthResponse.UserInfo.class))
            ),
            @ApiResponse(
                    responseCode = "401",
                    description = "Non authentifié"
            )
    })
    public ResponseEntity<AuthResponse.UserInfo> getCurrentUser(
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        log.info("GET /api/v1/auth/me - user: {}", userDetails.getUsername());
        AuthResponse.UserInfo userInfo = authService.getCurrentUser(userDetails.getUsername());
        return ResponseEntity.ok(userInfo);
    }

    /**
     * Endpoint de health check pour l'authentification
     */
    @GetMapping("/health")
    @Operation(summary = "Health check", description = "Vérifie que le service d'authentification est opérationnel")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Auth service is healthy");
    }
}

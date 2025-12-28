package com.voltguard.auth.service;

import com.voltguard.auth.dto.*;
import com.voltguard.auth.exception.EmailAlreadyExistsException;
import com.voltguard.auth.exception.InvalidTokenException;
import com.voltguard.auth.model.Role;
import com.voltguard.auth.model.User;
import com.voltguard.auth.repository.UserRepository;
import com.voltguard.auth.security.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

/**
 * Service d'authentification - Logique métier
 *
 * Ce service gère:
 * - L'inscription des nouveaux utilisateurs
 * - L'authentification (login)
 * - Le rafraîchissement des tokens
 * - La déconnexion
 *
 * Sécurité RGPD:
 * - Mots de passe TOUJOURS hachés avec BCrypt (jamais stockés en clair)
 * - Audit des connexions (lastLogin, failedAttempts)
 * - Verrouillage automatique après 5 échecs
 *
 * Analogie Électricien:
 * Ce service est le "poste de garde" à l'entrée du site industriel:
 * - Vérifie les identités (authentification)
 * - Délivre les badges (tokens JWT)
 * - Enregistre les entrées/sorties (audit)
 * - Bloque les accès suspects (rate limiting)
 */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    /**
     * Inscription d'un nouvel utilisateur
     *
     * Flow:
     * 1. Vérifie que l'email n'existe pas
     * 2. Hache le mot de passe avec BCrypt
     * 3. Crée l'utilisateur avec le rôle par défaut
     * 4. Génère les tokens JWT
     */
    public AuthResponse register(RegisterRequest request) {
        log.info("Tentative d'inscription pour: {}", request.getEmail());

        // 1. Vérifie l'unicité de l'email
        if (userRepository.existsByEmail(request.getEmail())) {
            log.warn("Inscription échouée - email déjà utilisé: {}", request.getEmail());
            throw new EmailAlreadyExistsException(request.getEmail());
        }

        // 2. Détermine le rôle (défaut = VIEWER)
        Set<String> roles = new HashSet<>();
        String requestedRole = request.getRole();
        if (requestedRole != null && Role.isValid(requestedRole)) {
            // En production, vérifier que l'appelant a le droit d'assigner ce rôle
            roles.add(requestedRole);
        } else {
            roles.add(Role.VIEWER); // Rôle par défaut
        }

        // 3. Crée l'utilisateur avec mot de passe haché
        User user = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword())) // BCrypt!
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .roles(roles)
                .enabled(true)
                .accountNonExpired(true)
                .accountNonLocked(true)
                .credentialsNonExpired(true)
                .build();

        User savedUser = userRepository.save(user);
        log.info("Utilisateur créé avec succès: {} (ID: {})", savedUser.getEmail(), savedUser.getId());

        // 4. Génère les tokens
        String accessToken = jwtService.generateToken(savedUser);
        String refreshToken = jwtService.generateRefreshToken(savedUser);

        return buildAuthResponse(savedUser, accessToken, refreshToken);
    }

    /**
     * Authentification d'un utilisateur existant
     *
     * Flow:
     * 1. Authentifie via Spring Security (vérifie email/password)
     * 2. Réinitialise le compteur d'échecs
     * 3. Met à jour lastLogin
     * 4. Génère les tokens JWT
     */
    public AuthResponse login(AuthRequest request) {
        log.info("Tentative de connexion pour: {}", request.getEmail());

        try {
            // 1. Authentification via Spring Security
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getEmail(),
                            request.getPassword()
                    )
            );

            // 2. Récupère l'utilisateur
            User user = userRepository.findByEmail(request.getEmail())
                    .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

            // 3. Réinitialise les échecs et met à jour lastLogin
            user.resetFailedAttempts();
            userRepository.save(user);

            log.info("Connexion réussie pour: {} (rôles: {})", user.getEmail(), user.getRoles());

            // 4. Génère les tokens
            String accessToken = jwtService.generateToken(user);
            String refreshToken = jwtService.generateRefreshToken(user);

            return buildAuthResponse(user, accessToken, refreshToken);

        } catch (AuthenticationException e) {
            // Incrémente le compteur d'échecs
            userRepository.findByEmail(request.getEmail()).ifPresent(user -> {
                user.incrementFailedAttempts();
                userRepository.save(user);
                log.warn("Échec de connexion pour {} - Tentative {} sur 5",
                        request.getEmail(), user.getFailedLoginAttempts());
            });
            throw e;
        }
    }

    /**
     * Rafraîchissement du token d'accès
     *
     * Utilise le refresh token (longue durée) pour obtenir
     * un nouveau access token (courte durée) sans re-saisir le mot de passe.
     */
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        String refreshToken = request.getRefreshToken();

        // 1. Extrait le username du refresh token
        String userEmail = jwtService.extractUsername(refreshToken);

        if (userEmail == null) {
            throw InvalidTokenException.invalid();
        }

        // 2. Charge l'utilisateur
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(InvalidTokenException::invalid);

        // 3. Valide le refresh token
        if (!jwtService.isTokenValid(refreshToken, user)) {
            throw InvalidTokenException.expired();
        }

        // 4. Génère un nouveau access token
        String newAccessToken = jwtService.generateToken(user);

        log.info("Token rafraîchi pour: {}", userEmail);

        return buildAuthResponse(user, newAccessToken, refreshToken);
    }

    /**
     * Récupère les informations de l'utilisateur courant
     */
    @Transactional(readOnly = true)
    public AuthResponse.UserInfo getCurrentUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

        return AuthResponse.UserInfo.builder()
                .id(user.getId())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .roles(user.getRoles())
                .build();
    }

    /**
     * Construit la réponse d'authentification
     */
    private AuthResponse buildAuthResponse(User user, String accessToken, String refreshToken) {
        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresIn(jwtService.getJwtExpiration() / 1000) // En secondes
                .user(AuthResponse.UserInfo.builder()
                        .id(user.getId())
                        .email(user.getEmail())
                        .firstName(user.getFirstName())
                        .lastName(user.getLastName())
                        .roles(user.getRoles())
                        .build())
                .build();
    }
}

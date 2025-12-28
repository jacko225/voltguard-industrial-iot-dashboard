package com.voltguard.auth.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.UnsupportedJwtException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.SignatureException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Service de gestion des JSON Web Tokens (JWT)
 *
 * Le JWT est comme un "badge d'accès électronique temporaire":
 * - Signé cryptographiquement (impossible à falsifier)
 * - Contient l'identité et les rôles (claims)
 * - Expire automatiquement (durée de validité)
 *
 * Structure d'un JWT:
 * ┌─────────────┬─────────────┬─────────────┐
 * │   HEADER    │   PAYLOAD   │  SIGNATURE  │
 * │ (algo HS256)│ (claims)    │ (HMAC-SHA)  │
 * └─────────────┴─────────────┴─────────────┘
 *
 * Sécurité:
 * - Clé secrète de 256 bits minimum (HS256)
 * - Durée de vie courte (15 min pour access token)
 * - Refresh token pour renouvellement
 * - Validation complète à chaque requête
 */
@Service
@Slf4j
public class JwtService {

    @Value("${jwt.secret}")
    private String secretKey;

    @Value("${jwt.expiration:900000}") // 15 minutes par défaut
    private long jwtExpiration;

    @Value("${jwt.refresh-expiration:604800000}") // 7 jours par défaut
    private long refreshExpiration;

    /**
     * Génère un Access Token pour un utilisateur authentifié
     */
    public String generateToken(UserDetails userDetails) {
        Map<String, Object> extraClaims = new HashMap<>();
        // Ajoute les rôles dans le token
        extraClaims.put("roles", userDetails.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toList()));
        return generateToken(extraClaims, userDetails);
    }

    /**
     * Génère un token avec des claims personnalisés
     */
    public String generateToken(Map<String, Object> extraClaims, UserDetails userDetails) {
        return buildToken(extraClaims, userDetails, jwtExpiration);
    }

    /**
     * Génère un Refresh Token (durée de vie plus longue)
     */
    public String generateRefreshToken(UserDetails userDetails) {
        return buildToken(new HashMap<>(), userDetails, refreshExpiration);
    }

    /**
     * Construction du token JWT
     */
    private String buildToken(Map<String, Object> extraClaims, UserDetails userDetails, long expiration) {
        return Jwts.builder()
                .claims(extraClaims)
                .subject(userDetails.getUsername())
                .issuedAt(new Date(System.currentTimeMillis()))
                .expiration(new Date(System.currentTimeMillis() + expiration))
                .signWith(getSigningKey())
                .compact();
    }

    /**
     * Extrait le username (email) du token
     */
    public String extractUsername(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    /**
     * Extrait une claim spécifique du token
     */
    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    /**
     * Valide le token
     * Vérifie:
     * - La signature (non falsifié)
     * - L'expiration (non expiré)
     * - Le sujet (correspond à l'utilisateur)
     */
    public boolean isTokenValid(String token, UserDetails userDetails) {
        try {
            final String username = extractUsername(token);
            return (username.equals(userDetails.getUsername())) && !isTokenExpired(token);
        } catch (ExpiredJwtException e) {
            log.warn("Token expiré pour l'utilisateur: {}", e.getClaims().getSubject());
            return false;
        } catch (SignatureException e) {
            log.error("Signature JWT invalide - tentative de falsification détectée!");
            return false;
        } catch (MalformedJwtException e) {
            log.error("Token JWT malformé");
            return false;
        } catch (UnsupportedJwtException e) {
            log.error("Token JWT non supporté");
            return false;
        } catch (IllegalArgumentException e) {
            log.error("Claims JWT vides");
            return false;
        }
    }

    /**
     * Vérifie si le token est expiré
     */
    public boolean isTokenExpired(String token) {
        return extractExpiration(token).before(new Date());
    }

    /**
     * Extrait la date d'expiration du token
     */
    private Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    /**
     * Extrait toutes les claims du token
     */
    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    /**
     * Génère la clé de signature à partir du secret
     * Utilise HMAC-SHA256 (minimum 256 bits)
     */
    private SecretKey getSigningKey() {
        byte[] keyBytes = Decoders.BASE64.decode(secretKey);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    /**
     * Retourne la durée de validité de l'access token (en ms)
     */
    public long getJwtExpiration() {
        return jwtExpiration;
    }

    /**
     * Retourne la durée de validité du refresh token (en ms)
     */
    public long getRefreshExpiration() {
        return refreshExpiration;
    }
}

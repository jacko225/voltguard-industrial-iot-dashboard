package com.voltguard.auth.repository;

import com.voltguard.auth.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Repository pour l'accès aux données utilisateurs
 *
 * Utilise Spring Data JPA pour générer automatiquement les requêtes SQL.
 *
 * Sécurité:
 * - Requêtes paramétrées (protection injection SQL)
 * - Pas d'exposition directe du mot de passe haché
 */
@Repository
public interface UserRepository extends JpaRepository<User, java.util.UUID> {

    /**
     * Recherche un utilisateur par email (identifiant unique)
     * Utilisé pour l'authentification
     */
    Optional<User> findByEmail(String email);

    /**
     * Vérifie si un email existe déjà (pour l'inscription)
     */
    boolean existsByEmail(String email);

    /**
     * Recherche les utilisateurs par rôle
     */
    @Query("SELECT u FROM User u JOIN u.roles r WHERE r = :role")
    List<User> findByRole(@Param("role") String role);

    /**
     * Recherche les utilisateurs actifs
     */
    List<User> findByEnabledTrue();

    /**
     * Recherche les comptes verrouillés
     */
    @Query("SELECT u FROM User u WHERE u.lockedUntil IS NOT NULL AND u.lockedUntil > :now")
    List<User> findLockedAccounts(@Param("now") LocalDateTime now);

    /**
     * Met à jour la date de dernière connexion
     */
    @Modifying
    @Query("UPDATE User u SET u.lastLogin = :loginTime WHERE u.id = :userId")
    void updateLastLogin(@Param("userId") java.util.UUID userId, @Param("loginTime") LocalDateTime loginTime);

    /**
     * Incrémente le compteur d'échecs de connexion
     */
    @Modifying
    @Query("UPDATE User u SET u.failedLoginAttempts = u.failedLoginAttempts + 1 WHERE u.email = :email")
    void incrementFailedAttempts(@Param("email") String email);

    /**
     * Réinitialise le compteur d'échecs et déverrouille le compte
     */
    @Modifying
    @Query("UPDATE User u SET u.failedLoginAttempts = 0, u.lockedUntil = NULL, u.lastLogin = :loginTime WHERE u.email = :email")
    void resetFailedAttemptsAndUpdateLogin(@Param("email") String email, @Param("loginTime") LocalDateTime loginTime);

    /**
     * Verrouille un compte jusqu'à une date donnée
     */
    @Modifying
    @Query("UPDATE User u SET u.lockedUntil = :lockUntil WHERE u.email = :email")
    void lockAccount(@Param("email") String email, @Param("lockUntil") LocalDateTime lockUntil);

    /**
     * Désactive un compte (soft delete - RGPD compliant)
     */
    @Modifying
    @Query("UPDATE User u SET u.enabled = false WHERE u.id = :userId")
    void disableAccount(@Param("userId") java.util.UUID userId);

    /**
     * Compte le nombre d'utilisateurs par rôle (pour statistiques)
     */
    @Query("SELECT r, COUNT(u) FROM User u JOIN u.roles r GROUP BY r")
    List<Object[]> countUsersByRole();

    /**
     * Recherche les utilisateurs connectés récemment (dernières 24h)
     */
    @Query("SELECT u FROM User u WHERE u.lastLogin > :since ORDER BY u.lastLogin DESC")
    List<User> findRecentlyActiveUsers(@Param("since") LocalDateTime since);
}

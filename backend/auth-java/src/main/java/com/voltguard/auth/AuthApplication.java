package com.voltguard.auth;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * VoltGuard Authentication Service
 *
 * Point d'entrée du microservice d'authentification.
 *
 * Responsabilités:
 * - Authentification des utilisateurs (login/register)
 * - Génération et validation des tokens JWT
 * - Gestion des rôles et permissions (RBAC)
 * - Audit des connexions
 *
 * Analogie Électricien:
 * Ce service est le "tableau de contrôle d'accès" du système.
 * Comme un badge d'accès dans un bâtiment industriel:
 * - Vérifie l'identité (authentification)
 * - Contrôle les zones accessibles (autorisation)
 * - Enregistre les passages (audit)
 */
@SpringBootApplication
public class AuthApplication {

    public static void main(String[] args) {
        SpringApplication.run(AuthApplication.class, args);
    }
}

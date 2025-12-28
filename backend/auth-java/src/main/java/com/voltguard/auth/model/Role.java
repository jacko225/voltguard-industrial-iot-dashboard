package com.voltguard.auth.model;

/**
 * Rôles disponibles dans VoltGuard
 *
 * Système RBAC (Role-Based Access Control) inspiré des habilitations électriques:
 *
 * Analogie avec les habilitations électriques NF C18-510:
 * - ROLE_ADMIN    → BC (Chargé de consignation) - Accès total
 * - ROLE_MANAGER  → BR (Chargé d'intervention) - Gestion de site
 * - ROLE_OPERATOR → B2V (Chargé de travaux) - Actions terrain
 * - ROLE_VIEWER   → B0 (Non électricien) - Lecture seule
 *
 * Matrice des permissions:
 * ┌──────────────────┬───────┬─────────┬──────────┬────────┐
 * │ Action           │ ADMIN │ MANAGER │ OPERATOR │ VIEWER │
 * ├──────────────────┼───────┼─────────┼──────────┼────────┤
 * │ Lire dashboard   │   ✓   │    ✓    │    ✓     │   ✓    │
 * │ Lire alertes     │   ✓   │    ✓    │    ✓     │   ✓    │
 * │ Acquitter alerte │   ✓   │    ✓    │    ✓     │   ✗    │
 * │ Modifier config  │   ✓   │    ✓    │    ✗     │   ✗    │
 * │ Gérer users      │   ✓   │    ✗    │    ✗     │   ✗    │
 * │ Accès admin      │   ✓   │    ✗    │    ✗     │   ✗    │
 * └──────────────────┴───────┴─────────┴──────────┴────────┘
 */
public final class Role {

    private Role() {
        // Classe utilitaire - pas d'instanciation
    }

    /**
     * Administrateur système
     * Équivalent BC (Chargé de consignation)
     * - Accès total à toutes les fonctionnalités
     * - Gestion des utilisateurs
     * - Configuration système
     * - Audit logs
     */
    public static final String ADMIN = "ROLE_ADMIN";

    /**
     * Responsable de site / Manager
     * Équivalent BR (Chargé d'intervention générale)
     * - Gestion des équipements de son site
     * - Configuration des seuils d'alerte
     * - Génération de rapports
     * - Pas d'accès à la gestion des utilisateurs
     */
    public static final String MANAGER = "ROLE_MANAGER";

    /**
     * Opérateur / Électricien terrain
     * Équivalent B2V (Chargé de travaux)
     * - Consultation du dashboard
     * - Acquittement des alertes
     * - Actions de maintenance
     * - Pas de modification de configuration
     */
    public static final String OPERATOR = "ROLE_OPERATOR";

    /**
     * Visualisation seule
     * Équivalent B0 (Non électricien accompagné)
     * - Lecture du dashboard uniquement
     * - Consultation des rapports
     * - Aucune action possible
     */
    public static final String VIEWER = "ROLE_VIEWER";

    /**
     * Tous les rôles disponibles
     */
    public static final String[] ALL_ROLES = {
        ADMIN, MANAGER, OPERATOR, VIEWER
    };

    /**
     * Vérifie si un rôle est valide
     */
    public static boolean isValid(String role) {
        for (String validRole : ALL_ROLES) {
            if (validRole.equals(role)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Retourne le niveau hiérarchique du rôle (pour comparaisons)
     * Plus le nombre est élevé, plus le rôle a de privilèges
     */
    public static int getHierarchyLevel(String role) {
        return switch (role) {
            case ADMIN -> 100;
            case MANAGER -> 75;
            case OPERATOR -> 50;
            case VIEWER -> 25;
            default -> 0;
        };
    }
}

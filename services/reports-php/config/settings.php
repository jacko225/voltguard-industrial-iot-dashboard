<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Configuration
 * =============================================================================
 *
 * Configuration centralisée du service de rapports.
 *
 * ANALOGIE ÉLECTRICIEN:
 * Comme le carnet de câblage d'une installation :
 * - Tous les paramètres documentés
 * - Valeurs par défaut sécurisées
 * - Surcharge par environnement
 *
 * =============================================================================
 */

declare(strict_types=1);

use Monolog\Logger;

return [
    // =========================================================================
    // APPLICATION
    // =========================================================================
    'app' => [
        'name' => 'VoltGuard Reports Service',
        'version' => '1.0.0',
        'env' => $_ENV['APP_ENV'] ?? 'development',
        'debug' => filter_var($_ENV['APP_DEBUG'] ?? true, FILTER_VALIDATE_BOOLEAN),
    ],

    // =========================================================================
    // BASE DE DONNÉES
    // =========================================================================
    'database' => [
        'driver' => 'pgsql',
        'host' => $_ENV['DB_HOST'] ?? 'localhost',
        'port' => (int) ($_ENV['DB_PORT'] ?? 5432),
        'database' => $_ENV['DB_DATABASE'] ?? 'voltguard',
        'username' => $_ENV['DB_USERNAME'] ?? 'voltguard',
        'password' => $_ENV['DB_PASSWORD'] ?? 'voltguard_secret_2024',
        'charset' => 'utf8',
        'options' => [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ],
    ],

    // =========================================================================
    // SÉCURITÉ JWT
    // =========================================================================
    'jwt' => [
        'secret' => $_ENV['JWT_SECRET'] ?? 'voltguard-jwt-secret-change-in-production',
        'algorithm' => 'HS256',
    ],

    // =========================================================================
    // LOGGING
    // =========================================================================
    'logger' => [
        'name' => 'voltguard-reports',
        'path' => __DIR__ . '/../storage/logs/app.log',
        'level' => Logger::DEBUG,
    ],

    // =========================================================================
    // RAPPORTS
    // =========================================================================
    'reports' => [
        // Répertoire de stockage des rapports générés
        'storage_path' => __DIR__ . '/../storage/reports',

        // Durée de rétention des rapports (en jours)
        'retention_days' => 30,

        // Taille maximale d'un rapport (en Mo)
        'max_size_mb' => 50,

        // Formats supportés
        'formats' => ['pdf', 'excel', 'csv'],

        // Configuration PDF
        'pdf' => [
            'author' => 'VoltGuard System',
            'creator' => 'VoltGuard Reports Service',
            'subject' => 'Rapport VoltGuard IoT',
            'keywords' => 'voltguard, iot, rapport, énergie',
            'font_family' => 'helvetica',
            'font_size' => 10,
            'margin_left' => 15,
            'margin_right' => 15,
            'margin_top' => 27,
            'margin_bottom' => 25,
        ],

        // Configuration Excel
        'excel' => [
            'creator' => 'VoltGuard Reports Service',
            'company' => 'VoltGuard',
        ],
    ],

    // =========================================================================
    // ENTREPRISE (pour les en-têtes de rapports)
    // =========================================================================
    'company' => [
        'name' => $_ENV['COMPANY_NAME'] ?? 'VoltGuard Industries',
        'address' => $_ENV['COMPANY_ADDRESS'] ?? '123 Rue de l\'Énergie, 75001 Paris',
        'phone' => $_ENV['COMPANY_PHONE'] ?? '+33 1 23 45 67 89',
        'email' => $_ENV['COMPANY_EMAIL'] ?? 'contact@voltguard.io',
        'website' => $_ENV['COMPANY_WEBSITE'] ?? 'https://voltguard.io',
        'logo_path' => __DIR__ . '/../assets/logo.png',
    ],
];

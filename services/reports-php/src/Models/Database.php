<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Connexion Base de Données
 * =============================================================================
 *
 * Gestion de la connexion PDO à PostgreSQL.
 *
 * ANALOGIE ÉLECTRICIEN:
 * Comme le câble d'alimentation principal :
 * - Point d'entrée unique pour les données
 * - Protection contre les surcharges (prepared statements)
 * - Isolation des circuits (transactions)
 *
 * =============================================================================
 */

declare(strict_types=1);

namespace VoltGuard\Reports\Models;

use PDO;
use PDOException;
use Psr\Log\LoggerInterface;

class Database
{
    private static ?PDO $instance = null;
    private array $config;
    private ?LoggerInterface $logger;

    public function __construct(array $config, ?LoggerInterface $logger = null)
    {
        $this->config = $config;
        $this->logger = $logger;
    }

    /**
     * Obtient l'instance PDO (Singleton pattern).
     */
    public function getConnection(): PDO
    {
        if (self::$instance === null) {
            self::$instance = $this->createConnection();
        }

        return self::$instance;
    }

    /**
     * Crée une nouvelle connexion PDO.
     */
    private function createConnection(): PDO
    {
        $dsn = sprintf(
            '%s:host=%s;port=%d;dbname=%s',
            $this->config['driver'],
            $this->config['host'],
            $this->config['port'],
            $this->config['database']
        );

        try {
            $pdo = new PDO(
                $dsn,
                $this->config['username'],
                $this->config['password'],
                $this->config['options']
            );

            $this->logger?->info('Database connection established', [
                'host' => $this->config['host'],
                'database' => $this->config['database'],
            ]);

            return $pdo;
        } catch (PDOException $e) {
            $this->logger?->error('Database connection failed', [
                'error' => $e->getMessage(),
            ]);

            throw new PDOException(
                'Connexion à la base de données impossible: ' . $e->getMessage(),
                (int) $e->getCode(),
                $e
            );
        }
    }

    /**
     * Vérifie la santé de la connexion.
     */
    public function healthCheck(): array
    {
        try {
            $pdo = $this->getConnection();
            $stmt = $pdo->query('SELECT 1');
            $stmt->fetch();

            return [
                'status' => 'healthy',
                'database' => $this->config['database'],
                'host' => $this->config['host'],
            ];
        } catch (PDOException $e) {
            return [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Ferme la connexion (pour les tests).
     */
    public static function closeConnection(): void
    {
        self::$instance = null;
    }
}

<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Contrôleur Health Check
 * =============================================================================
 */

declare(strict_types=1);

namespace VoltGuard\Reports\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use VoltGuard\Reports\Models\Database;

class HealthController
{
    private Database $database;
    private float $startTime;

    public function __construct(Database $database)
    {
        $this->database = $database;
        $this->startTime = $_SERVER['REQUEST_TIME_FLOAT'] ?? microtime(true);
    }

    /**
     * GET /health
     * Health check complet.
     */
    public function health(Request $request, Response $response): Response
    {
        $dbHealth = $this->database->healthCheck();

        $storageWritable = is_writable(__DIR__ . '/../../storage/reports');

        $status = ($dbHealth['status'] === 'healthy' && $storageWritable) ? 'healthy' : 'unhealthy';

        $data = [
            'status' => $status,
            'service' => 'reports-php',
            'version' => '1.0.0',
            'uptime' => round(microtime(true) - $this->startTime, 2),
            'checks' => [
                'database' => $dbHealth['status'],
                'storage' => $storageWritable ? 'writable' : 'not_writable',
            ],
            'timestamp' => date('c'),
        ];

        $response->getBody()->write(json_encode($data));

        return $response
            ->withStatus($status === 'healthy' ? 200 : 503)
            ->withHeader('Content-Type', 'application/json');
    }

    /**
     * GET /live
     * Liveness probe pour Kubernetes.
     */
    public function live(Request $request, Response $response): Response
    {
        $data = [
            'alive' => true,
            'timestamp' => date('c'),
        ];

        $response->getBody()->write(json_encode($data));

        return $response
            ->withStatus(200)
            ->withHeader('Content-Type', 'application/json');
    }

    /**
     * GET /ready
     * Readiness probe pour Kubernetes.
     */
    public function ready(Request $request, Response $response): Response
    {
        $dbHealth = $this->database->healthCheck();
        $ready = $dbHealth['status'] === 'healthy';

        $data = [
            'ready' => $ready,
            'database' => $dbHealth['status'],
            'timestamp' => date('c'),
        ];

        $response->getBody()->write(json_encode($data));

        return $response
            ->withStatus($ready ? 200 : 503)
            ->withHeader('Content-Type', 'application/json');
    }
}

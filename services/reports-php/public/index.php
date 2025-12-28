<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Point d'entrée
 * =============================================================================
 *
 * Service de génération de rapports pour VoltGuard IoT.
 *
 * ANALOGIE ÉLECTRICIEN:
 * Comme le bureau d'études d'une installation :
 * - Génère les rapports de contrôle (PDF)
 * - Exporte les mesures (Excel)
 * - Archive les documents (stockage)
 *
 * =============================================================================
 */

declare(strict_types=1);

use DI\Container;
use Slim\Factory\AppFactory;
use Slim\Routing\RouteCollectorProxy;
use Monolog\Logger;
use Monolog\Handler\StreamHandler;
use VoltGuard\Reports\Controllers\ReportController;
use VoltGuard\Reports\Controllers\HealthController;
use VoltGuard\Reports\Models\Database;
use VoltGuard\Reports\Models\ReportRepository;
use VoltGuard\Reports\Services\PdfGenerator;
use VoltGuard\Reports\Services\ExcelGenerator;

require __DIR__ . '/../vendor/autoload.php';

// Chargement des variables d'environnement
if (file_exists(__DIR__ . '/../.env')) {
    $dotenv = Dotenv\Dotenv::createImmutable(__DIR__ . '/..');
    $dotenv->safeLoad();
}

// Configuration
$settings = require __DIR__ . '/../config/settings.php';

// =============================================================================
// CONTAINER DI
// =============================================================================

$container = new Container();

// Logger
$container->set(Logger::class, function () use ($settings) {
    $logger = new Logger($settings['logger']['name']);
    $logger->pushHandler(new StreamHandler(
        $settings['logger']['path'],
        $settings['logger']['level']
    ));
    // Ajout de la sortie console en dev
    if ($settings['app']['debug']) {
        $logger->pushHandler(new StreamHandler('php://stdout', Logger::DEBUG));
    }
    return $logger;
});

// Database
$container->set(Database::class, function () use ($settings, $container) {
    return new Database($settings['database'], $container->get(Logger::class));
});

// Repository
$container->set(ReportRepository::class, function () use ($container) {
    return new ReportRepository($container->get(Database::class));
});

// PDF Generator
$container->set(PdfGenerator::class, function () use ($settings, $container) {
    return new PdfGenerator($settings, $container->get(Logger::class));
});

// Excel Generator
$container->set(ExcelGenerator::class, function () use ($settings, $container) {
    return new ExcelGenerator($settings, $container->get(Logger::class));
});

// Controllers
$container->set(HealthController::class, function () use ($container) {
    return new HealthController($container->get(Database::class));
});

$container->set(ReportController::class, function () use ($settings, $container) {
    return new ReportController(
        $container->get(ReportRepository::class),
        $container->get(PdfGenerator::class),
        $container->get(ExcelGenerator::class),
        $settings,
        $container->get(Logger::class)
    );
});

// =============================================================================
// APPLICATION SLIM
// =============================================================================

AppFactory::setContainer($container);
$app = AppFactory::create();

// Middleware
$app->addBodyParsingMiddleware();
$app->addRoutingMiddleware();

// Error Middleware
$errorMiddleware = $app->addErrorMiddleware(
    $settings['app']['debug'],
    true,
    true
);

// =============================================================================
// ROUTES
// =============================================================================

// Root
$app->get('/', function ($request, $response) {
    $data = [
        'service' => 'VoltGuard Reports Service',
        'version' => '1.0.0',
        'description' => 'Service de génération de rapports PDF/Excel',
        'endpoints' => [
            'GET /health' => 'Health check',
            'GET /live' => 'Liveness probe',
            'GET /ready' => 'Readiness probe',
            'GET /reports' => 'Liste des rapports',
            'POST /reports/generate' => 'Générer un rapport',
            'POST /reports/incident' => 'Générer un rapport d\'incident',
            'GET /reports/download/{filename}' => 'Télécharger un rapport',
            'GET /reports/stats' => 'Statistiques des rapports',
        ],
    ];

    $response->getBody()->write(json_encode($data, JSON_PRETTY_PRINT));
    return $response->withHeader('Content-Type', 'application/json');
});

// Health routes
$app->get('/health', [HealthController::class, 'health']);
$app->get('/live', [HealthController::class, 'live']);
$app->get('/ready', [HealthController::class, 'ready']);

// Reports routes
$app->group('/reports', function (RouteCollectorProxy $group) {
    $group->get('', [ReportController::class, 'list']);
    $group->post('/generate', [ReportController::class, 'generate']);
    $group->post('/incident', [ReportController::class, 'generateIncident']);
    $group->get('/download/{filename}', [ReportController::class, 'download']);
    $group->get('/stats', [ReportController::class, 'stats']);
});

// =============================================================================
// RUN
// =============================================================================

$app->run();

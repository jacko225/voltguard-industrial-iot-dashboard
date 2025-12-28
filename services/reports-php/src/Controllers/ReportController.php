<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Contrôleur des Rapports
 * =============================================================================
 *
 * Endpoints API pour la génération et gestion des rapports.
 *
 * =============================================================================
 */

declare(strict_types=1);

namespace VoltGuard\Reports\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use VoltGuard\Reports\Models\ReportRepository;
use VoltGuard\Reports\Services\PdfGenerator;
use VoltGuard\Reports\Services\ExcelGenerator;
use Psr\Log\LoggerInterface;

class ReportController
{
    private ReportRepository $repository;
    private PdfGenerator $pdfGenerator;
    private ExcelGenerator $excelGenerator;
    private ?LoggerInterface $logger;
    private string $storagePath;

    public function __construct(
        ReportRepository $repository,
        PdfGenerator $pdfGenerator,
        ExcelGenerator $excelGenerator,
        array $settings,
        ?LoggerInterface $logger = null
    ) {
        $this->repository = $repository;
        $this->pdfGenerator = $pdfGenerator;
        $this->excelGenerator = $excelGenerator;
        $this->logger = $logger;
        $this->storagePath = $settings['reports']['storage_path'] ?? __DIR__ . '/../../storage/reports';
    }

    /**
     * GET /reports
     * Liste les rapports générés.
     */
    public function list(Request $request, Response $response): Response
    {
        $queryParams = $request->getQueryParams();
        $limit = min((int) ($queryParams['limit'] ?? 50), 100);

        $reports = $this->repository->getReportHistory($limit);

        return $this->jsonResponse($response, [
            'success' => true,
            'data' => $reports,
            'count' => count($reports),
        ]);
    }

    /**
     * POST /reports/generate
     * Génère un nouveau rapport.
     */
    public function generate(Request $request, Response $response): Response
    {
        $body = $request->getParsedBody() ?? [];

        // Validation des paramètres
        $reportType = $body['type'] ?? 'daily';
        $format = $body['format'] ?? 'pdf';
        $startDate = new \DateTime($body['start_date'] ?? '-1 day');
        $endDate = new \DateTime($body['end_date'] ?? 'now');

        if (!in_array($format, ['pdf', 'excel', 'csv'])) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'Format non supporté. Utilisez: pdf, excel, csv',
            ], 400);
        }

        if (!in_array($reportType, ['daily', 'weekly', 'monthly', 'incident', 'audit'])) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'Type de rapport non supporté',
            ], 400);
        }

        try {
            // Collecte des données
            $data = [
                'equipment_stats' => $this->repository->getEquipmentStats($startDate, $endDate),
                'alerts' => $this->repository->getAlerts($startDate, $endDate),
                'alerts_summary' => $this->repository->getAlertsSummary($startDate, $endDate),
                'metrics' => $this->repository->getMetrics($startDate, $endDate),
            ];

            // Génération selon le format
            $filepath = match ($format) {
                'pdf' => $this->pdfGenerator->generateActivityReport($data, $startDate, $endDate, $reportType),
                'excel' => $this->excelGenerator->generateReport($data, $startDate, $endDate, $reportType),
                'csv' => $this->excelGenerator->exportToCsv($data['metrics'], 'metrics'),
            };

            // Sauvegarde des métadonnées
            $reportId = $this->repository->saveReportMetadata([
                'title' => $this->getReportTitle($reportType, $startDate),
                'report_type' => $reportType,
                'format' => $format,
                'file_path' => $filepath,
                'file_size' => filesize($filepath),
                'parameters' => [
                    'start_date' => $startDate->format('Y-m-d'),
                    'end_date' => $endDate->format('Y-m-d'),
                ],
                'generated_by' => $body['user_id'] ?? null,
            ]);

            $this->logger?->info('Report generated', [
                'id' => $reportId,
                'type' => $reportType,
                'format' => $format,
            ]);

            return $this->jsonResponse($response, [
                'success' => true,
                'data' => [
                    'id' => $reportId,
                    'type' => $reportType,
                    'format' => $format,
                    'file_path' => $filepath,
                    'file_size' => filesize($filepath),
                    'download_url' => '/reports/download/' . basename($filepath),
                ],
            ], 201);

        } catch (\Exception $e) {
            $this->logger?->error('Report generation failed', [
                'error' => $e->getMessage(),
            ]);

            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'Erreur lors de la génération du rapport',
                'details' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /reports/incident
     * Génère un rapport d'incident spécifique.
     */
    public function generateIncident(Request $request, Response $response): Response
    {
        $body = $request->getParsedBody() ?? [];

        if (empty($body['alert_id'])) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'alert_id requis',
            ], 400);
        }

        try {
            // Récupérer les détails de l'alerte
            $startDate = new \DateTime('-30 days');
            $endDate = new \DateTime('now');
            $alerts = $this->repository->getAlerts($startDate, $endDate);

            $alert = null;
            foreach ($alerts as $a) {
                if ($a['id'] === $body['alert_id']) {
                    $alert = $a;
                    break;
                }
            }

            if (!$alert) {
                return $this->jsonResponse($response, [
                    'success' => false,
                    'error' => 'Alerte non trouvée',
                ], 404);
            }

            // Contexte additionnel
            $context = [
                'timeline' => $body['timeline'] ?? [],
            ];

            $filepath = $this->pdfGenerator->generateIncidentReport($alert, $context);

            return $this->jsonResponse($response, [
                'success' => true,
                'data' => [
                    'alert_id' => $body['alert_id'],
                    'file_path' => $filepath,
                    'download_url' => '/reports/download/' . basename($filepath),
                ],
            ], 201);

        } catch (\Exception $e) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * GET /reports/download/{filename}
     * Télécharge un rapport généré.
     */
    public function download(Request $request, Response $response, array $args): Response
    {
        $filename = basename($args['filename'] ?? '');

        if (empty($filename)) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'Nom de fichier requis',
            ], 400);
        }

        $filepath = $this->storagePath . '/' . $filename;

        if (!file_exists($filepath)) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'Fichier non trouvé',
            ], 404);
        }

        // Déterminer le type MIME
        $extension = pathinfo($filename, PATHINFO_EXTENSION);
        $mimeType = match ($extension) {
            'pdf' => 'application/pdf',
            'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'csv' => 'text/csv',
            default => 'application/octet-stream',
        };

        // Envoi du fichier
        $response = $response
            ->withHeader('Content-Type', $mimeType)
            ->withHeader('Content-Disposition', 'attachment; filename="' . $filename . '"')
            ->withHeader('Content-Length', (string) filesize($filepath))
            ->withHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

        $response->getBody()->write(file_get_contents($filepath));

        return $response;
    }

    /**
     * GET /reports/stats
     * Statistiques sur les rapports générés.
     */
    public function stats(Request $request, Response $response): Response
    {
        $reports = $this->repository->getReportHistory(1000);

        $stats = [
            'total' => count($reports),
            'by_type' => [],
            'by_format' => [],
            'total_size' => 0,
        ];

        foreach ($reports as $report) {
            $type = $report['report_type'] ?? 'unknown';
            $format = $report['format'] ?? 'unknown';

            $stats['by_type'][$type] = ($stats['by_type'][$type] ?? 0) + 1;
            $stats['by_format'][$format] = ($stats['by_format'][$format] ?? 0) + 1;
            $stats['total_size'] += (int) ($report['file_size'] ?? 0);
        }

        $stats['total_size_mb'] = round($stats['total_size'] / 1024 / 1024, 2);

        return $this->jsonResponse($response, [
            'success' => true,
            'data' => $stats,
        ]);
    }

    /**
     * Génère le titre du rapport.
     */
    private function getReportTitle(string $type, \DateTime $date): string
    {
        return match ($type) {
            'daily' => 'Rapport Journalier - ' . $date->format('d/m/Y'),
            'weekly' => 'Rapport Hebdomadaire - Semaine ' . $date->format('W'),
            'monthly' => 'Rapport Mensuel - ' . $date->format('F Y'),
            'incident' => 'Rapport d\'Incident - ' . $date->format('d/m/Y H:i'),
            'audit' => 'Rapport d\'Audit - ' . $date->format('d/m/Y'),
            default => 'Rapport VoltGuard - ' . $date->format('d/m/Y'),
        };
    }

    /**
     * Helper pour les réponses JSON.
     */
    private function jsonResponse(Response $response, array $data, int $status = 200): Response
    {
        $response->getBody()->write(json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

        return $response
            ->withStatus($status)
            ->withHeader('Content-Type', 'application/json');
    }
}

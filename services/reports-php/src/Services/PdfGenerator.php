<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Générateur PDF
 * =============================================================================
 *
 * Génération de rapports PDF avec TCPDF.
 *
 * ANALOGIE ÉLECTRICIEN:
 * Comme un rapport de contrôle Consuel :
 * - En-tête avec identification du site
 * - Tableaux de mesures
 * - Graphiques et indicateurs
 * - Conclusions et recommandations
 *
 * =============================================================================
 */

declare(strict_types=1);

namespace VoltGuard\Reports\Services;

use TCPDF;
use DateTimeInterface;
use Psr\Log\LoggerInterface;

class PdfGenerator
{
    private array $config;
    private array $companyInfo;
    private ?LoggerInterface $logger;

    public function __construct(array $settings, ?LoggerInterface $logger = null)
    {
        $this->config = $settings['reports']['pdf'];
        $this->companyInfo = $settings['company'];
        $this->logger = $logger;
    }

    /**
     * Génère un rapport d'activité quotidien/hebdomadaire/mensuel.
     */
    public function generateActivityReport(
        array $data,
        DateTimeInterface $startDate,
        DateTimeInterface $endDate,
        string $reportType = 'daily'
    ): string {
        $pdf = $this->createPdf();

        // Page de titre
        $this->addTitlePage($pdf, $this->getReportTitle($reportType), $startDate, $endDate);

        // Résumé exécutif
        $pdf->AddPage();
        $this->addExecutiveSummary($pdf, $data);

        // Statistiques des équipements
        if (!empty($data['equipment_stats'])) {
            $pdf->AddPage();
            $this->addEquipmentStats($pdf, $data['equipment_stats']);
        }

        // Tableau des alertes
        if (!empty($data['alerts'])) {
            $pdf->AddPage();
            $this->addAlertsSection($pdf, $data['alerts'], $data['alerts_summary'] ?? []);
        }

        // Métriques détaillées
        if (!empty($data['metrics'])) {
            $pdf->AddPage();
            $this->addMetricsSection($pdf, $data['metrics']);
        }

        // Génération du fichier
        $filename = $this->generateFilename($reportType, $startDate);
        $filepath = $this->config['storage_path'] ?? __DIR__ . '/../../storage/reports';
        $fullPath = $filepath . '/' . $filename;

        $pdf->Output($fullPath, 'F');

        $this->logger?->info('PDF report generated', [
            'type' => $reportType,
            'path' => $fullPath,
            'size' => filesize($fullPath),
        ]);

        return $fullPath;
    }

    /**
     * Génère un rapport d'incident.
     */
    public function generateIncidentReport(array $alert, array $context = []): string
    {
        $pdf = $this->createPdf();

        // Page de titre incident
        $pdf->AddPage();
        $this->addIncidentTitle($pdf, $alert);

        // Détails de l'incident
        $this->addIncidentDetails($pdf, $alert);

        // Contexte et timeline
        if (!empty($context['timeline'])) {
            $pdf->AddPage();
            $this->addTimeline($pdf, $context['timeline']);
        }

        // Recommandations
        $pdf->AddPage();
        $this->addRecommendations($pdf, $alert);

        // Génération
        $filename = sprintf(
            'incident_%s_%s.pdf',
            $alert['id'] ?? 'unknown',
            date('Ymd_His')
        );
        $filepath = ($this->config['storage_path'] ?? __DIR__ . '/../../storage/reports') . '/' . $filename;

        $pdf->Output($filepath, 'F');

        return $filepath;
    }

    /**
     * Crée une instance PDF configurée.
     */
    private function createPdf(): TCPDF
    {
        $pdf = new TCPDF('P', 'mm', 'A4', true, 'UTF-8', false);

        // Métadonnées
        $pdf->SetCreator($this->config['creator'] ?? 'VoltGuard');
        $pdf->SetAuthor($this->config['author'] ?? 'VoltGuard System');
        $pdf->SetTitle('Rapport VoltGuard');
        $pdf->SetSubject($this->config['subject'] ?? 'Rapport IoT');
        $pdf->SetKeywords($this->config['keywords'] ?? 'voltguard, iot, rapport');

        // Marges
        $pdf->SetMargins(
            $this->config['margin_left'] ?? 15,
            $this->config['margin_top'] ?? 27,
            $this->config['margin_right'] ?? 15
        );
        $pdf->SetAutoPageBreak(true, $this->config['margin_bottom'] ?? 25);

        // En-tête personnalisé
        $pdf->setHeaderCallback(function ($pdf) {
            $this->addHeader($pdf);
        });

        // Pied de page
        $pdf->setFooterCallback(function ($pdf) {
            $this->addFooter($pdf);
        });

        // Police par défaut
        $pdf->SetFont(
            $this->config['font_family'] ?? 'helvetica',
            '',
            $this->config['font_size'] ?? 10
        );

        return $pdf;
    }

    /**
     * Ajoute l'en-tête sur chaque page.
     */
    private function addHeader(TCPDF $pdf): void
    {
        $pdf->SetY(10);
        $pdf->SetFont('helvetica', 'B', 12);
        $pdf->SetTextColor(59, 130, 246); // Bleu VoltGuard

        // Logo (si disponible)
        // $pdf->Image($this->companyInfo['logo_path'], 15, 10, 30);

        $pdf->Cell(0, 10, $this->companyInfo['name'], 0, 1, 'R');

        // Ligne de séparation
        $pdf->SetDrawColor(59, 130, 246);
        $pdf->Line(15, 22, 195, 22);
    }

    /**
     * Ajoute le pied de page sur chaque page.
     */
    private function addFooter(TCPDF $pdf): void
    {
        $pdf->SetY(-20);
        $pdf->SetFont('helvetica', 'I', 8);
        $pdf->SetTextColor(128, 128, 128);

        // Numéro de page
        $pdf->Cell(0, 10, 'Page ' . $pdf->getAliasNumPage() . '/' . $pdf->getAliasNbPages(), 0, 0, 'C');

        $pdf->SetY(-15);
        $pdf->Cell(0, 10, 'Généré le ' . date('d/m/Y à H:i') . ' - ' . $this->companyInfo['website'], 0, 0, 'C');
    }

    /**
     * Ajoute la page de titre.
     */
    private function addTitlePage(
        TCPDF $pdf,
        string $title,
        DateTimeInterface $startDate,
        DateTimeInterface $endDate
    ): void {
        $pdf->AddPage();
        $pdf->SetPrintHeader(false);
        $pdf->SetPrintFooter(false);

        // Titre principal
        $pdf->SetY(80);
        $pdf->SetFont('helvetica', 'B', 28);
        $pdf->SetTextColor(15, 23, 42); // Slate 900
        $pdf->Cell(0, 20, $title, 0, 1, 'C');

        // Sous-titre avec période
        $pdf->SetFont('helvetica', '', 14);
        $pdf->SetTextColor(100, 116, 139); // Slate 500
        $pdf->Cell(0, 10, sprintf(
            'Période du %s au %s',
            $startDate->format('d/m/Y'),
            $endDate->format('d/m/Y')
        ), 0, 1, 'C');

        // Informations entreprise
        $pdf->SetY(200);
        $pdf->SetFont('helvetica', '', 10);
        $pdf->Cell(0, 6, $this->companyInfo['name'], 0, 1, 'C');
        $pdf->Cell(0, 6, $this->companyInfo['address'], 0, 1, 'C');
        $pdf->Cell(0, 6, $this->companyInfo['email'], 0, 1, 'C');

        // Rétablir header/footer pour les pages suivantes
        $pdf->SetPrintHeader(true);
        $pdf->SetPrintFooter(true);
    }

    /**
     * Ajoute le résumé exécutif.
     */
    private function addExecutiveSummary(TCPDF $pdf, array $data): void
    {
        $this->addSectionTitle($pdf, 'Résumé Exécutif');

        $summary = [
            ['label' => 'Équipements surveillés', 'value' => count($data['equipment_stats'] ?? [])],
            ['label' => 'Alertes générées', 'value' => count($data['alerts'] ?? [])],
            ['label' => 'Mesures collectées', 'value' => count($data['metrics'] ?? [])],
        ];

        // Calcul des alertes critiques
        $criticalAlerts = array_filter(
            $data['alerts'] ?? [],
            fn($a) => in_array($a['severity'], ['critical', 'emergency'])
        );
        $summary[] = ['label' => 'Alertes critiques', 'value' => count($criticalAlerts)];

        // Affichage en tableau
        $pdf->SetFont('helvetica', '', 11);
        foreach ($summary as $item) {
            $pdf->SetFont('helvetica', '', 11);
            $pdf->Cell(100, 8, $item['label'], 0, 0, 'L');
            $pdf->SetFont('helvetica', 'B', 11);
            $pdf->Cell(0, 8, (string) $item['value'], 0, 1, 'R');
        }

        $pdf->Ln(10);

        // État global
        $status = count($criticalAlerts) > 0 ? 'ATTENTION REQUISE' : 'NOMINAL';
        $statusColor = count($criticalAlerts) > 0 ? [239, 68, 68] : [34, 197, 94];

        $pdf->SetFont('helvetica', 'B', 14);
        $pdf->SetTextColor(...$statusColor);
        $pdf->Cell(0, 10, 'État global : ' . $status, 0, 1, 'C');
        $pdf->SetTextColor(0, 0, 0);
    }

    /**
     * Ajoute la section des statistiques équipements.
     */
    private function addEquipmentStats(TCPDF $pdf, array $stats): void
    {
        $this->addSectionTitle($pdf, 'Statistiques par Équipement');

        // En-têtes du tableau
        $header = ['Équipement', 'Type', 'Status', 'Moy.', 'Min', 'Max', 'Unité'];
        $widths = [40, 25, 20, 25, 20, 20, 15];

        $pdf->SetFillColor(59, 130, 246);
        $pdf->SetTextColor(255, 255, 255);
        $pdf->SetFont('helvetica', 'B', 9);

        foreach ($header as $i => $col) {
            $pdf->Cell($widths[$i], 7, $col, 1, 0, 'C', true);
        }
        $pdf->Ln();

        // Données
        $pdf->SetTextColor(0, 0, 0);
        $pdf->SetFont('helvetica', '', 8);
        $fill = false;

        foreach ($stats as $row) {
            $pdf->SetFillColor(248, 250, 252);

            $pdf->Cell($widths[0], 6, $row['name'] ?? '-', 1, 0, 'L', $fill);
            $pdf->Cell($widths[1], 6, $row['type'] ?? '-', 1, 0, 'C', $fill);

            // Status avec couleur
            $statusColor = $this->getStatusColor($row['status'] ?? 'unknown');
            $pdf->SetTextColor(...$statusColor);
            $pdf->Cell($widths[2], 6, $row['status'] ?? '-', 1, 0, 'C', $fill);
            $pdf->SetTextColor(0, 0, 0);

            $pdf->Cell($widths[3], 6, number_format((float)($row['avg_value'] ?? 0), 2), 1, 0, 'R', $fill);
            $pdf->Cell($widths[4], 6, number_format((float)($row['min_value'] ?? 0), 2), 1, 0, 'R', $fill);
            $pdf->Cell($widths[5], 6, number_format((float)($row['max_value'] ?? 0), 2), 1, 0, 'R', $fill);
            $pdf->Cell($widths[6], 6, $row['unit'] ?? '-', 1, 1, 'C', $fill);

            $fill = !$fill;
        }
    }

    /**
     * Ajoute la section des alertes.
     */
    private function addAlertsSection(TCPDF $pdf, array $alerts, array $summary): void
    {
        $this->addSectionTitle($pdf, 'Journal des Alertes');

        // Résumé par sévérité
        if (!empty($summary)) {
            $pdf->SetFont('helvetica', 'B', 10);
            $pdf->Cell(0, 8, 'Répartition par sévérité :', 0, 1);
            $pdf->SetFont('helvetica', '', 9);

            foreach ($summary as $s) {
                $color = $this->getSeverityColor($s['severity']);
                $pdf->SetTextColor(...$color);
                $pdf->Cell(40, 6, ucfirst($s['severity']), 0, 0);
                $pdf->SetTextColor(0, 0, 0);
                $pdf->Cell(0, 6, sprintf(
                    '%d alertes (%d résolues)',
                    $s['count'],
                    $s['resolved_count']
                ), 0, 1);
            }
            $pdf->Ln(5);
        }

        // Tableau des alertes (limité aux 20 dernières)
        $recentAlerts = array_slice($alerts, 0, 20);

        $header = ['Date', 'Équipement', 'Type', 'Sévérité', 'Titre'];
        $widths = [30, 30, 30, 20, 55];

        $pdf->SetFillColor(59, 130, 246);
        $pdf->SetTextColor(255, 255, 255);
        $pdf->SetFont('helvetica', 'B', 8);

        foreach ($header as $i => $col) {
            $pdf->Cell($widths[$i], 6, $col, 1, 0, 'C', true);
        }
        $pdf->Ln();

        $pdf->SetFont('helvetica', '', 7);
        $fill = false;

        foreach ($recentAlerts as $alert) {
            $pdf->SetFillColor(248, 250, 252);
            $pdf->SetTextColor(0, 0, 0);

            $date = new \DateTime($alert['created_at']);
            $pdf->Cell($widths[0], 5, $date->format('d/m H:i'), 1, 0, 'C', $fill);
            $pdf->Cell($widths[1], 5, substr($alert['equipment_code'] ?? '-', 0, 15), 1, 0, 'L', $fill);
            $pdf->Cell($widths[2], 5, $alert['alert_type'] ?? '-', 1, 0, 'C', $fill);

            $sevColor = $this->getSeverityColor($alert['severity']);
            $pdf->SetTextColor(...$sevColor);
            $pdf->Cell($widths[3], 5, $alert['severity'] ?? '-', 1, 0, 'C', $fill);
            $pdf->SetTextColor(0, 0, 0);

            $pdf->Cell($widths[4], 5, substr($alert['title'] ?? '-', 0, 40), 1, 1, 'L', $fill);

            $fill = !$fill;
        }
    }

    /**
     * Ajoute la section des métriques.
     */
    private function addMetricsSection(TCPDF $pdf, array $metrics): void
    {
        $this->addSectionTitle($pdf, 'Métriques Collectées');

        $pdf->SetFont('helvetica', '', 10);
        $pdf->Cell(0, 8, sprintf('Total : %d mesures enregistrées', count($metrics)), 0, 1);

        // Grouper par type de métrique
        $byType = [];
        foreach ($metrics as $m) {
            $type = $m['metric_type'] ?? 'unknown';
            $byType[$type] = ($byType[$type] ?? 0) + 1;
        }

        $pdf->Ln(5);
        $pdf->SetFont('helvetica', 'B', 10);
        $pdf->Cell(0, 8, 'Répartition par type :', 0, 1);
        $pdf->SetFont('helvetica', '', 9);

        foreach ($byType as $type => $count) {
            $pdf->Cell(60, 6, ucfirst($type), 0, 0);
            $pdf->Cell(0, 6, $count . ' mesures', 0, 1);
        }
    }

    /**
     * Ajoute un titre de section.
     */
    private function addSectionTitle(TCPDF $pdf, string $title): void
    {
        $pdf->SetFont('helvetica', 'B', 16);
        $pdf->SetTextColor(15, 23, 42);

        // Barre colorée à gauche
        $pdf->SetFillColor(59, 130, 246);
        $pdf->Rect($pdf->GetX(), $pdf->GetY(), 4, 10, 'F');
        $pdf->SetX($pdf->GetX() + 8);

        $pdf->Cell(0, 10, $title, 0, 1);
        $pdf->Ln(5);
        $pdf->SetTextColor(0, 0, 0);
    }

    /**
     * Ajoute le titre d'un rapport d'incident.
     */
    private function addIncidentTitle(TCPDF $pdf, array $alert): void
    {
        $pdf->SetFont('helvetica', 'B', 24);
        $pdf->SetTextColor(239, 68, 68); // Rouge
        $pdf->Cell(0, 20, 'RAPPORT D\'INCIDENT', 0, 1, 'C');

        $pdf->SetFont('helvetica', '', 14);
        $pdf->SetTextColor(0, 0, 0);
        $pdf->Cell(0, 10, 'Référence : ' . ($alert['id'] ?? 'N/A'), 0, 1, 'C');
    }

    /**
     * Ajoute les détails d'un incident.
     */
    private function addIncidentDetails(TCPDF $pdf, array $alert): void
    {
        $pdf->Ln(10);
        $this->addSectionTitle($pdf, 'Détails de l\'Incident');

        $details = [
            'Type' => $alert['alert_type'] ?? '-',
            'Sévérité' => strtoupper($alert['severity'] ?? '-'),
            'Équipement' => $alert['equipment_name'] ?? ($alert['equipment_code'] ?? '-'),
            'Date de détection' => $alert['created_at'] ?? '-',
            'Valeur détectée' => $alert['detected_value'] ?? '-',
            'Plage attendue' => $alert['expected_range'] ?? '-',
            'Statut' => ($alert['is_resolved'] ?? false) ? 'Résolu' : 'En cours',
        ];

        $pdf->SetFont('helvetica', '', 11);
        foreach ($details as $label => $value) {
            $pdf->SetFont('helvetica', 'B', 11);
            $pdf->Cell(50, 8, $label . ' :', 0, 0);
            $pdf->SetFont('helvetica', '', 11);
            $pdf->Cell(0, 8, (string) $value, 0, 1);
        }

        // Description
        if (!empty($alert['description'])) {
            $pdf->Ln(5);
            $pdf->SetFont('helvetica', 'B', 11);
            $pdf->Cell(0, 8, 'Description :', 0, 1);
            $pdf->SetFont('helvetica', '', 10);
            $pdf->MultiCell(0, 6, $alert['description'], 0, 'L');
        }
    }

    /**
     * Ajoute une timeline d'événements.
     */
    private function addTimeline(TCPDF $pdf, array $events): void
    {
        $this->addSectionTitle($pdf, 'Chronologie des Événements');

        foreach ($events as $event) {
            $pdf->SetFont('helvetica', 'B', 9);
            $pdf->Cell(40, 6, $event['timestamp'] ?? '-', 0, 0);
            $pdf->SetFont('helvetica', '', 9);
            $pdf->Cell(0, 6, $event['description'] ?? '-', 0, 1);
        }
    }

    /**
     * Ajoute les recommandations.
     */
    private function addRecommendations(TCPDF $pdf, array $alert): void
    {
        $this->addSectionTitle($pdf, 'Recommandations');

        $recommendations = $this->getRecommendations($alert);

        $pdf->SetFont('helvetica', '', 10);
        foreach ($recommendations as $i => $rec) {
            $pdf->Cell(10, 6, ($i + 1) . '.', 0, 0);
            $pdf->MultiCell(0, 6, $rec, 0, 'L');
            $pdf->Ln(2);
        }
    }

    /**
     * Génère des recommandations basées sur l'alerte.
     */
    private function getRecommendations(array $alert): array
    {
        $recommendations = [];
        $severity = $alert['severity'] ?? 'info';

        if ($severity === 'emergency' || $severity === 'critical') {
            $recommendations[] = 'Intervention immédiate requise sur l\'équipement concerné.';
            $recommendations[] = 'Vérifier l\'état physique de l\'installation et les connexions.';
            $recommendations[] = 'Consulter les logs système pour identifier la cause racine.';
        }

        if ($alert['alert_type'] === 'consumption_spike') {
            $recommendations[] = 'Vérifier la charge connectée et les équipements en fonctionnement.';
            $recommendations[] = 'Contrôler l\'absence de court-circuit ou de défaut d\'isolement.';
        }

        if ($alert['alert_type'] === 'suspicious_access') {
            $recommendations[] = 'Examiner les logs d\'accès et identifier l\'origine de l\'anomalie.';
            $recommendations[] = 'Vérifier l\'intégrité des systèmes de contrôle.';
            $recommendations[] = 'Contacter l\'équipe cybersécurité si nécessaire.';
        }

        $recommendations[] = 'Documenter l\'incident et les actions correctives.';
        $recommendations[] = 'Mettre à jour le registre de maintenance.';

        return $recommendations;
    }

    /**
     * Retourne la couleur associée à un statut.
     */
    private function getStatusColor(string $status): array
    {
        return match ($status) {
            'online' => [34, 197, 94],    // Vert
            'warning' => [250, 204, 21],  // Jaune
            'offline' => [239, 68, 68],   // Rouge
            default => [100, 116, 139],   // Gris
        };
    }

    /**
     * Retourne la couleur associée à une sévérité.
     */
    private function getSeverityColor(string $severity): array
    {
        return match ($severity) {
            'emergency' => [127, 29, 29],  // Rouge foncé
            'critical' => [239, 68, 68],   // Rouge
            'warning' => [234, 179, 8],    // Jaune
            'info' => [59, 130, 246],      // Bleu
            default => [100, 116, 139],    // Gris
        };
    }

    /**
     * Génère un nom de fichier pour le rapport.
     */
    private function generateFilename(string $type, DateTimeInterface $date): string
    {
        return sprintf(
            'voltguard_%s_%s.pdf',
            $type,
            $date->format('Ymd_His')
        );
    }

    /**
     * Retourne le titre du rapport selon le type.
     */
    private function getReportTitle(string $type): string
    {
        return match ($type) {
            'daily' => 'Rapport Journalier',
            'weekly' => 'Rapport Hebdomadaire',
            'monthly' => 'Rapport Mensuel',
            'audit' => 'Rapport d\'Audit',
            default => 'Rapport d\'Activité',
        };
    }
}

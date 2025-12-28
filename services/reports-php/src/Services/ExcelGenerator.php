<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Générateur Excel
 * =============================================================================
 *
 * Génération de rapports Excel avec PhpSpreadsheet.
 *
 * ANALOGIE ÉLECTRICIEN:
 * Comme un tableau de mesures de contrôle :
 * - Données brutes exportables
 * - Calculs et formules intégrés
 * - Graphiques de tendance
 *
 * =============================================================================
 */

declare(strict_types=1);

namespace VoltGuard\Reports\Services;

use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Style\Color;
use PhpOffice\PhpSpreadsheet\Chart\Chart;
use PhpOffice\PhpSpreadsheet\Chart\DataSeries;
use PhpOffice\PhpSpreadsheet\Chart\DataSeriesValues;
use PhpOffice\PhpSpreadsheet\Chart\PlotArea;
use PhpOffice\PhpSpreadsheet\Chart\Title;
use PhpOffice\PhpSpreadsheet\Chart\Legend;
use DateTimeInterface;
use Psr\Log\LoggerInterface;

class ExcelGenerator
{
    private array $config;
    private ?LoggerInterface $logger;

    // Couleurs VoltGuard
    private const COLOR_PRIMARY = '3B82F6';   // Bleu
    private const COLOR_SUCCESS = '22C55E';   // Vert
    private const COLOR_WARNING = 'FACC15';   // Jaune
    private const COLOR_DANGER = 'EF4444';    // Rouge
    private const COLOR_HEADER = '1E293B';    // Slate 800
    private const COLOR_LIGHT = 'F8FAFC';     // Slate 50

    public function __construct(array $settings, ?LoggerInterface $logger = null)
    {
        $this->config = $settings['reports']['excel'] ?? [];
        $this->logger = $logger;
    }

    /**
     * Génère un rapport Excel complet.
     */
    public function generateReport(
        array $data,
        DateTimeInterface $startDate,
        DateTimeInterface $endDate,
        string $reportType = 'daily'
    ): string {
        $spreadsheet = new Spreadsheet();

        // Métadonnées
        $spreadsheet->getProperties()
            ->setCreator($this->config['creator'] ?? 'VoltGuard')
            ->setCompany($this->config['company'] ?? 'VoltGuard')
            ->setTitle('Rapport VoltGuard - ' . ucfirst($reportType))
            ->setSubject('Rapport d\'activité')
            ->setDescription(sprintf(
                'Rapport généré du %s au %s',
                $startDate->format('d/m/Y'),
                $endDate->format('d/m/Y')
            ));

        // Onglet Résumé
        $this->createSummarySheet($spreadsheet, $data, $startDate, $endDate);

        // Onglet Équipements
        if (!empty($data['equipment_stats'])) {
            $this->createEquipmentSheet($spreadsheet, $data['equipment_stats']);
        }

        // Onglet Alertes
        if (!empty($data['alerts'])) {
            $this->createAlertsSheet($spreadsheet, $data['alerts']);
        }

        // Onglet Métriques
        if (!empty($data['metrics'])) {
            $this->createMetricsSheet($spreadsheet, $data['metrics']);
        }

        // Supprimer la feuille par défaut si on en a créé d'autres
        if ($spreadsheet->getSheetCount() > 1) {
            $spreadsheet->removeSheetByIndex(0);
        }

        // Activer le premier onglet
        $spreadsheet->setActiveSheetIndex(0);

        // Génération du fichier
        $filename = sprintf(
            'voltguard_%s_%s.xlsx',
            $reportType,
            $startDate->format('Ymd_His')
        );
        $storagePath = $this->config['storage_path'] ?? __DIR__ . '/../../storage/reports';
        $filepath = $storagePath . '/' . $filename;

        $writer = new Xlsx($spreadsheet);
        $writer->save($filepath);

        $this->logger?->info('Excel report generated', [
            'type' => $reportType,
            'path' => $filepath,
            'size' => filesize($filepath),
        ]);

        return $filepath;
    }

    /**
     * Exporte les données en CSV simple.
     */
    public function exportToCsv(array $data, string $dataType): string
    {
        $filename = sprintf(
            'voltguard_%s_export_%s.csv',
            $dataType,
            date('Ymd_His')
        );
        $storagePath = $this->config['storage_path'] ?? __DIR__ . '/../../storage/reports';
        $filepath = $storagePath . '/' . $filename;

        $handle = fopen($filepath, 'w');

        // BOM UTF-8 pour Excel
        fwrite($handle, "\xEF\xBB\xBF");

        if (!empty($data)) {
            // En-têtes
            fputcsv($handle, array_keys($data[0]), ';');

            // Données
            foreach ($data as $row) {
                fputcsv($handle, array_values($row), ';');
            }
        }

        fclose($handle);

        return $filepath;
    }

    /**
     * Crée l'onglet Résumé.
     */
    private function createSummarySheet(
        Spreadsheet $spreadsheet,
        array $data,
        DateTimeInterface $startDate,
        DateTimeInterface $endDate
    ): void {
        $sheet = $spreadsheet->createSheet();
        $sheet->setTitle('Résumé');

        // Titre
        $sheet->setCellValue('A1', 'RAPPORT VOLTGUARD');
        $sheet->mergeCells('A1:F1');
        $this->applyTitleStyle($sheet, 'A1:F1');

        // Période
        $sheet->setCellValue('A3', 'Période :');
        $sheet->setCellValue('B3', sprintf(
            '%s au %s',
            $startDate->format('d/m/Y'),
            $endDate->format('d/m/Y')
        ));
        $sheet->getStyle('A3')->getFont()->setBold(true);

        // Statistiques globales
        $row = 5;
        $sheet->setCellValue('A' . $row, 'STATISTIQUES GLOBALES');
        $sheet->mergeCells('A' . $row . ':C' . $row);
        $this->applySectionHeaderStyle($sheet, 'A' . $row . ':C' . $row);

        $row++;
        $stats = [
            'Équipements surveillés' => count($data['equipment_stats'] ?? []),
            'Total des alertes' => count($data['alerts'] ?? []),
            'Alertes critiques' => count(array_filter(
                $data['alerts'] ?? [],
                fn($a) => in_array($a['severity'] ?? '', ['critical', 'emergency'])
            )),
            'Mesures collectées' => count($data['metrics'] ?? []),
        ];

        foreach ($stats as $label => $value) {
            $sheet->setCellValue('A' . $row, $label);
            $sheet->setCellValue('B' . $row, $value);
            $sheet->getStyle('A' . $row)->getFont()->setBold(true);
            $row++;
        }

        // Résumé des alertes par sévérité
        if (!empty($data['alerts_summary'])) {
            $row += 2;
            $sheet->setCellValue('A' . $row, 'ALERTES PAR SÉVÉRITÉ');
            $sheet->mergeCells('A' . $row . ':D' . $row);
            $this->applySectionHeaderStyle($sheet, 'A' . $row . ':D' . $row);

            $row++;
            $headers = ['Sévérité', 'Total', 'Résolues', 'Acquittées'];
            $col = 'A';
            foreach ($headers as $header) {
                $sheet->setCellValue($col . $row, $header);
                $col++;
            }
            $this->applyTableHeaderStyle($sheet, 'A' . $row . ':D' . $row);

            foreach ($data['alerts_summary'] as $summary) {
                $row++;
                $sheet->setCellValue('A' . $row, ucfirst($summary['severity']));
                $sheet->setCellValue('B' . $row, $summary['count']);
                $sheet->setCellValue('C' . $row, $summary['resolved_count']);
                $sheet->setCellValue('D' . $row, $summary['acknowledged_count']);

                // Couleur selon sévérité
                $color = $this->getSeverityColor($summary['severity']);
                $sheet->getStyle('A' . $row)->getFont()->getColor()->setRGB($color);
            }
        }

        // Ajuster les largeurs
        $sheet->getColumnDimension('A')->setWidth(25);
        $sheet->getColumnDimension('B')->setWidth(15);
        $sheet->getColumnDimension('C')->setWidth(15);
        $sheet->getColumnDimension('D')->setWidth(15);
    }

    /**
     * Crée l'onglet Équipements.
     */
    private function createEquipmentSheet(Spreadsheet $spreadsheet, array $equipments): void
    {
        $sheet = $spreadsheet->createSheet();
        $sheet->setTitle('Équipements');

        // En-têtes
        $headers = ['Code', 'Nom', 'Type', 'Status', 'Moyenne', 'Min', 'Max', 'Unité', 'Nb Mesures'];
        $col = 'A';
        foreach ($headers as $header) {
            $sheet->setCellValue($col . '1', $header);
            $col++;
        }
        $this->applyTableHeaderStyle($sheet, 'A1:I1');

        // Données
        $row = 2;
        foreach ($equipments as $eq) {
            $sheet->setCellValue('A' . $row, $eq['code'] ?? '-');
            $sheet->setCellValue('B' . $row, $eq['name'] ?? '-');
            $sheet->setCellValue('C' . $row, $eq['type'] ?? '-');
            $sheet->setCellValue('D' . $row, $eq['status'] ?? '-');
            $sheet->setCellValue('E' . $row, round((float)($eq['avg_value'] ?? 0), 2));
            $sheet->setCellValue('F' . $row, round((float)($eq['min_value'] ?? 0), 2));
            $sheet->setCellValue('G' . $row, round((float)($eq['max_value'] ?? 0), 2));
            $sheet->setCellValue('H' . $row, $eq['unit'] ?? '-');
            $sheet->setCellValue('I' . $row, $eq['metric_count'] ?? 0);

            // Couleur du status
            $statusColor = $this->getStatusColor($eq['status'] ?? 'unknown');
            $sheet->getStyle('D' . $row)->getFont()->getColor()->setRGB($statusColor);

            // Alternance de couleurs
            if ($row % 2 === 0) {
                $sheet->getStyle('A' . $row . ':I' . $row)->getFill()
                    ->setFillType(Fill::FILL_SOLID)
                    ->getStartColor()->setRGB(self::COLOR_LIGHT);
            }

            $row++;
        }

        // Auto-filtre
        $sheet->setAutoFilter('A1:I' . ($row - 1));

        // Ajuster les largeurs
        foreach (range('A', 'I') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }
    }

    /**
     * Crée l'onglet Alertes.
     */
    private function createAlertsSheet(Spreadsheet $spreadsheet, array $alerts): void
    {
        $sheet = $spreadsheet->createSheet();
        $sheet->setTitle('Alertes');

        // En-têtes
        $headers = ['Date', 'Équipement', 'Type', 'Sévérité', 'Titre', 'Valeur', 'Attendu', 'Résolu'];
        $col = 'A';
        foreach ($headers as $header) {
            $sheet->setCellValue($col . '1', $header);
            $col++;
        }
        $this->applyTableHeaderStyle($sheet, 'A1:H1');

        // Données
        $row = 2;
        foreach ($alerts as $alert) {
            $date = new \DateTime($alert['created_at'] ?? 'now');

            $sheet->setCellValue('A' . $row, $date->format('d/m/Y H:i'));
            $sheet->setCellValue('B' . $row, $alert['equipment_code'] ?? '-');
            $sheet->setCellValue('C' . $row, $alert['alert_type'] ?? '-');
            $sheet->setCellValue('D' . $row, strtoupper($alert['severity'] ?? '-'));
            $sheet->setCellValue('E' . $row, $alert['title'] ?? '-');
            $sheet->setCellValue('F' . $row, $alert['detected_value'] ?? '-');
            $sheet->setCellValue('G' . $row, $alert['expected_range'] ?? '-');
            $sheet->setCellValue('H' . $row, ($alert['is_resolved'] ?? false) ? 'Oui' : 'Non');

            // Couleur de la sévérité
            $sevColor = $this->getSeverityColor($alert['severity'] ?? 'info');
            $sheet->getStyle('D' . $row)->getFont()->getColor()->setRGB($sevColor);
            $sheet->getStyle('D' . $row)->getFont()->setBold(true);

            $row++;
        }

        // Auto-filtre
        $sheet->setAutoFilter('A1:H' . ($row - 1));

        // Ajuster les largeurs
        $sheet->getColumnDimension('A')->setWidth(18);
        $sheet->getColumnDimension('B')->setWidth(15);
        $sheet->getColumnDimension('C')->setWidth(20);
        $sheet->getColumnDimension('D')->setWidth(12);
        $sheet->getColumnDimension('E')->setWidth(40);
        $sheet->getColumnDimension('F')->setWidth(12);
        $sheet->getColumnDimension('G')->setWidth(15);
        $sheet->getColumnDimension('H')->setWidth(10);
    }

    /**
     * Crée l'onglet Métriques.
     */
    private function createMetricsSheet(Spreadsheet $spreadsheet, array $metrics): void
    {
        $sheet = $spreadsheet->createSheet();
        $sheet->setTitle('Métriques');

        // Limiter à 10000 lignes pour les performances
        $metrics = array_slice($metrics, 0, 10000);

        // En-têtes
        $headers = ['Date', 'Équipement', 'Type Métrique', 'Valeur', 'Unité', 'Qualité'];
        $col = 'A';
        foreach ($headers as $header) {
            $sheet->setCellValue($col . '1', $header);
            $col++;
        }
        $this->applyTableHeaderStyle($sheet, 'A1:F1');

        // Données
        $row = 2;
        foreach ($metrics as $metric) {
            $date = new \DateTime($metric['recorded_at'] ?? 'now');

            $sheet->setCellValue('A' . $row, $date->format('d/m/Y H:i:s'));
            $sheet->setCellValue('B' . $row, $metric['equipment_code'] ?? '-');
            $sheet->setCellValue('C' . $row, $metric['metric_type'] ?? '-');
            $sheet->setCellValue('D' . $row, (float)($metric['value'] ?? 0));
            $sheet->setCellValue('E' . $row, $metric['unit'] ?? '-');
            $sheet->setCellValue('F' . $row, $metric['quality'] ?? '-');

            $row++;
        }

        // Auto-filtre
        $sheet->setAutoFilter('A1:F' . ($row - 1));

        // Ajuster les largeurs
        foreach (range('A', 'F') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        // Note si données tronquées
        if (count($metrics) >= 10000) {
            $sheet->setCellValue('A' . ($row + 1), 'Note: Export limité à 10 000 lignes');
            $sheet->getStyle('A' . ($row + 1))->getFont()->setItalic(true);
        }
    }

    /**
     * Applique le style de titre.
     */
    private function applyTitleStyle($sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => [
                'bold' => true,
                'size' => 18,
                'color' => ['rgb' => self::COLOR_PRIMARY],
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical' => Alignment::VERTICAL_CENTER,
            ],
        ]);
    }

    /**
     * Applique le style d'en-tête de section.
     */
    private function applySectionHeaderStyle($sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => [
                'bold' => true,
                'size' => 12,
                'color' => ['rgb' => 'FFFFFF'],
            ],
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => self::COLOR_HEADER],
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_LEFT,
            ],
        ]);
    }

    /**
     * Applique le style d'en-tête de tableau.
     */
    private function applyTableHeaderStyle($sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => [
                'bold' => true,
                'color' => ['rgb' => 'FFFFFF'],
            ],
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => self::COLOR_PRIMARY],
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
            ],
            'borders' => [
                'allBorders' => [
                    'borderStyle' => Border::BORDER_THIN,
                ],
            ],
        ]);
    }

    /**
     * Retourne la couleur selon le status.
     */
    private function getStatusColor(string $status): string
    {
        return match ($status) {
            'online' => self::COLOR_SUCCESS,
            'warning' => self::COLOR_WARNING,
            'offline' => self::COLOR_DANGER,
            default => '64748B',
        };
    }

    /**
     * Retourne la couleur selon la sévérité.
     */
    private function getSeverityColor(string $severity): string
    {
        return match ($severity) {
            'emergency' => '7F1D1D',
            'critical' => self::COLOR_DANGER,
            'warning' => 'CA8A04',
            'info' => self::COLOR_PRIMARY,
            default => '64748B',
        };
    }
}

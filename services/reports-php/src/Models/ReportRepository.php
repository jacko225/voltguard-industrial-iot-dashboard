<?php

/**
 * =============================================================================
 * VOLTGUARD REPORTS - Repository des Rapports
 * =============================================================================
 *
 * Accès aux données pour la génération de rapports.
 *
 * =============================================================================
 */

declare(strict_types=1);

namespace VoltGuard\Reports\Models;

use PDO;
use DateTimeInterface;

class ReportRepository
{
    private PDO $pdo;

    public function __construct(Database $database)
    {
        $this->pdo = $database->getConnection();
    }

    /**
     * Récupère les métriques pour une période donnée.
     */
    public function getMetrics(
        DateTimeInterface $startDate,
        DateTimeInterface $endDate,
        ?string $equipmentId = null,
        ?string $metricType = null
    ): array {
        $sql = "
            SELECT
                m.id,
                m.equipment_id,
                e.equipment_id as equipment_code,
                e.name as equipment_name,
                e.type as equipment_type,
                m.metric_type,
                m.value,
                m.unit,
                m.quality,
                m.recorded_at
            FROM metrics m
            JOIN equipment e ON m.equipment_id = e.id
            WHERE m.recorded_at BETWEEN :start_date AND :end_date
        ";

        $params = [
            'start_date' => $startDate->format('Y-m-d H:i:s'),
            'end_date' => $endDate->format('Y-m-d H:i:s'),
        ];

        if ($equipmentId !== null) {
            $sql .= " AND e.equipment_id = :equipment_id";
            $params['equipment_id'] = $equipmentId;
        }

        if ($metricType !== null) {
            $sql .= " AND m.metric_type = :metric_type";
            $params['metric_type'] = $metricType;
        }

        $sql .= " ORDER BY m.recorded_at DESC";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return $stmt->fetchAll();
    }

    /**
     * Récupère les statistiques agrégées par équipement.
     */
    public function getEquipmentStats(
        DateTimeInterface $startDate,
        DateTimeInterface $endDate
    ): array {
        $sql = "
            SELECT
                e.equipment_id as code,
                e.name,
                e.type,
                e.status,
                COUNT(m.id) as metric_count,
                AVG(m.value) as avg_value,
                MIN(m.value) as min_value,
                MAX(m.value) as max_value,
                m.unit
            FROM equipment e
            LEFT JOIN metrics m ON e.id = m.equipment_id
                AND m.recorded_at BETWEEN :start_date AND :end_date
            GROUP BY e.id, e.equipment_id, e.name, e.type, e.status, m.unit
            ORDER BY e.equipment_id
        ";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([
            'start_date' => $startDate->format('Y-m-d H:i:s'),
            'end_date' => $endDate->format('Y-m-d H:i:s'),
        ]);

        return $stmt->fetchAll();
    }

    /**
     * Récupère les alertes pour une période donnée.
     */
    public function getAlerts(
        DateTimeInterface $startDate,
        DateTimeInterface $endDate,
        ?string $severity = null
    ): array {
        $sql = "
            SELECT
                a.id,
                a.alert_type,
                a.severity,
                a.title,
                a.description,
                a.detected_value,
                a.expected_range,
                a.is_acknowledged,
                a.is_resolved,
                a.created_at,
                e.equipment_id as equipment_code,
                e.name as equipment_name
            FROM alerts a
            LEFT JOIN equipment e ON a.equipment_id = e.id
            WHERE a.created_at BETWEEN :start_date AND :end_date
        ";

        $params = [
            'start_date' => $startDate->format('Y-m-d H:i:s'),
            'end_date' => $endDate->format('Y-m-d H:i:s'),
        ];

        if ($severity !== null) {
            $sql .= " AND a.severity = :severity";
            $params['severity'] = $severity;
        }

        $sql .= " ORDER BY a.created_at DESC";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return $stmt->fetchAll();
    }

    /**
     * Récupère le résumé des alertes par sévérité.
     */
    public function getAlertsSummary(
        DateTimeInterface $startDate,
        DateTimeInterface $endDate
    ): array {
        $sql = "
            SELECT
                severity,
                COUNT(*) as count,
                SUM(CASE WHEN is_resolved THEN 1 ELSE 0 END) as resolved_count,
                SUM(CASE WHEN is_acknowledged THEN 1 ELSE 0 END) as acknowledged_count
            FROM alerts
            WHERE created_at BETWEEN :start_date AND :end_date
            GROUP BY severity
            ORDER BY
                CASE severity
                    WHEN 'emergency' THEN 1
                    WHEN 'critical' THEN 2
                    WHEN 'warning' THEN 3
                    WHEN 'info' THEN 4
                END
        ";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([
            'start_date' => $startDate->format('Y-m-d H:i:s'),
            'end_date' => $endDate->format('Y-m-d H:i:s'),
        ]);

        return $stmt->fetchAll();
    }

    /**
     * Récupère la liste des équipements.
     */
    public function getEquipments(?string $status = null): array
    {
        $sql = "
            SELECT
                id,
                equipment_id as code,
                name,
                type,
                location,
                status,
                installed_at,
                last_maintenance,
                metadata
            FROM equipment
        ";

        $params = [];

        if ($status !== null) {
            $sql .= " WHERE status = :status";
            $params['status'] = $status;
        }

        $sql .= " ORDER BY equipment_id";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return $stmt->fetchAll();
    }

    /**
     * Sauvegarde les métadonnées d'un rapport généré.
     */
    public function saveReportMetadata(array $data): string
    {
        $sql = "
            INSERT INTO reports (title, report_type, format, file_path, file_size, parameters, generated_by)
            VALUES (:title, :report_type, :format, :file_path, :file_size, :parameters, :generated_by)
            RETURNING id
        ";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([
            'title' => $data['title'],
            'report_type' => $data['report_type'],
            'format' => $data['format'],
            'file_path' => $data['file_path'],
            'file_size' => $data['file_size'],
            'parameters' => json_encode($data['parameters'] ?? []),
            'generated_by' => $data['generated_by'] ?? null,
        ]);

        $result = $stmt->fetch();
        return $result['id'];
    }

    /**
     * Récupère l'historique des rapports générés.
     */
    public function getReportHistory(int $limit = 50): array
    {
        $sql = "
            SELECT
                r.id,
                r.title,
                r.report_type,
                r.format,
                r.file_path,
                r.file_size,
                r.parameters,
                r.created_at,
                u.email as generated_by_email
            FROM reports r
            LEFT JOIN users u ON r.generated_by = u.id
            ORDER BY r.created_at DESC
            LIMIT :limit
        ";

        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->fetchAll();
    }
}

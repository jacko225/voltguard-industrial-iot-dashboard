/**
 * Types pour le Dashboard VoltGuard
 *
 * Modèles de données pour le monitoring industriel IoT
 */

// =============================================================================
// EQUIPMENT & SENSORS
// =============================================================================

export type EquipmentStatus = 'online' | 'offline' | 'warning' | 'critical';

export interface Equipment {
  id: string;
  name: string;
  type: 'transformer' | 'panel' | 'meter' | 'sensor' | 'breaker';
  location: string;
  status: EquipmentStatus;
  lastUpdate: string;
}

export interface Sensor {
  id: string;
  equipmentId: string;
  type: 'voltage' | 'current' | 'power' | 'temperature' | 'frequency';
  value: number;
  unit: string;
  min: number;
  max: number;
  timestamp: string;
}

// =============================================================================
// METRICS & READINGS
// =============================================================================

export interface PowerReading {
  timestamp: string;
  activePower: number;      // kW
  reactivePower: number;    // kVAR
  apparentPower: number;    // kVA
  powerFactor: number;      // cos φ
}

export interface VoltageReading {
  timestamp: string;
  phaseA: number;
  phaseB: number;
  phaseC: number;
  neutral: number;
}

export interface CurrentReading {
  timestamp: string;
  phaseA: number;
  phaseB: number;
  phaseC: number;
}

export interface EnergyConsumption {
  timestamp: string;
  consumption: number;  // kWh
  cost: number;         // EUR
  co2: number;          // kg CO2
}

// =============================================================================
// ALERTS & NOTIFICATIONS
// =============================================================================

export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';

export interface Alert {
  id: string;
  equipmentId: string;
  equipmentName: string;
  type: string;
  message: string;
  severity: AlertSeverity;
  status: AlertStatus;
  createdAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  acknowledgedBy?: string;
}

// =============================================================================
// DASHBOARD WIDGETS
// =============================================================================

export interface DashboardStats {
  totalEquipment: number;
  onlineEquipment: number;
  activeAlerts: number;
  criticalAlerts: number;
  todayConsumption: number;
  monthlyConsumption: number;
  powerFactor: number;
  uptime: number;
}

export interface ChartDataPoint {
  timestamp: string;
  value: number;
  label?: string;
}

export interface TimeRange {
  start: Date;
  end: Date;
  label: string;
}

// =============================================================================
// API RESPONSES
// =============================================================================

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

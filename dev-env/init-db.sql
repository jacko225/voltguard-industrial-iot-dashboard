-- =============================================================================
-- VOLTGUARD - Initialisation Base de Données
-- =============================================================================
--
-- Script d'initialisation pour PostgreSQL.
-- Exécuté automatiquement au premier démarrage du conteneur.
--
-- ANALOGIE ÉLECTRICIEN:
-- Comme le câblage initial d'une installation :
-- - Création des circuits (tables)
-- - Mise en place des protections (contraintes)
-- - Étiquetage (commentaires)
--
-- =============================================================================

-- Extension pour les UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- SCHÉMA PRINCIPAL
-- =============================================================================

-- Table des utilisateurs (gérée par auth-service)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    enabled BOOLEAN DEFAULT true,
    account_non_expired BOOLEAN DEFAULT true,
    account_non_locked BOOLEAN DEFAULT true,
    credentials_non_expired BOOLEAN DEFAULT true,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP WITH TIME ZONE
);

-- Table des rôles (JPA @ElementCollection)
CREATE TABLE IF NOT EXISTS user_roles (
    user_id UUID NOT NULL,
    role VARCHAR(50) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Index pour les recherches fréquentes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_enabled ON users(enabled) WHERE enabled = true;
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);

-- Commentaire explicatif
COMMENT ON TABLE users IS 'Table des utilisateurs VoltGuard - Gérée par auth-service';
COMMENT ON TABLE user_roles IS 'Rôles des utilisateurs (RBAC)';

-- =============================================================================
-- TABLE DES ÉQUIPEMENTS
-- =============================================================================

CREATE TABLE IF NOT EXISTS equipment (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id VARCHAR(50) UNIQUE NOT NULL,  -- Ex: TGBT-001, MOTOR-042
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,  -- transformer, motor, ups, meter, etc.
    location VARCHAR(255),
    status VARCHAR(20) DEFAULT 'online',  -- online, warning, offline, maintenance
    installed_at DATE,
    last_maintenance DATE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_equipment_type ON equipment(type);
CREATE INDEX IF NOT EXISTS idx_equipment_status ON equipment(status);

COMMENT ON TABLE equipment IS 'Inventaire des équipements industriels surveillés';

-- =============================================================================
-- TABLE DES MÉTRIQUES
-- =============================================================================

CREATE TABLE IF NOT EXISTS metrics (
    id BIGSERIAL PRIMARY KEY,
    equipment_id UUID REFERENCES equipment(id) ON DELETE CASCADE,
    metric_type VARCHAR(50) NOT NULL,  -- power, voltage, current, frequency, temperature
    value DECIMAL(12, 4) NOT NULL,
    unit VARCHAR(20) NOT NULL,  -- kW, V, A, Hz, °C
    quality VARCHAR(20) DEFAULT 'good',  -- good, uncertain, bad
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index pour les requêtes temporelles (très fréquentes)
CREATE INDEX IF NOT EXISTS idx_metrics_equipment_time ON metrics(equipment_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_time ON metrics(recorded_at DESC);

-- Partitionnement par temps recommandé en production
COMMENT ON TABLE metrics IS 'Métriques temps réel des équipements - Envisager partitionnement en production';

-- =============================================================================
-- TABLE DES ALERTES
-- =============================================================================

CREATE TABLE IF NOT EXISTS alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id UUID REFERENCES equipment(id) ON DELETE SET NULL,
    alert_type VARCHAR(50) NOT NULL,  -- consumption_spike, consumption_drop, suspicious_access, etc.
    severity VARCHAR(20) NOT NULL,  -- info, warning, critical, emergency
    title VARCHAR(255) NOT NULL,
    description TEXT,
    detected_value DECIMAL(12, 4),
    expected_range VARCHAR(100),
    is_acknowledged BOOLEAN DEFAULT false,
    acknowledged_by UUID REFERENCES users(id),
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
CREATE INDEX IF NOT EXISTS idx_alerts_unresolved ON alerts(is_resolved) WHERE is_resolved = false;
CREATE INDEX IF NOT EXISTS idx_alerts_time ON alerts(created_at DESC);

COMMENT ON TABLE alerts IS 'Journal des alertes générées par le système de détection';

-- =============================================================================
-- TABLE DES RAPPORTS
-- =============================================================================

CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    report_type VARCHAR(50) NOT NULL,  -- daily, weekly, monthly, incident, audit
    format VARCHAR(20) NOT NULL,  -- pdf, excel, csv
    file_path VARCHAR(500),
    file_size INTEGER,
    parameters JSONB DEFAULT '{}',  -- Paramètres utilisés pour générer le rapport
    generated_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reports_type ON reports(report_type);
CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(generated_by);

COMMENT ON TABLE reports IS 'Historique des rapports générés - Géré par reports-service';

-- =============================================================================
-- TABLE D'AUDIT (Sécurité)
-- =============================================================================

CREATE TABLE IF NOT EXISTS audit_log (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,  -- login, logout, create_user, delete_equipment, etc.
    resource_type VARCHAR(50),  -- user, equipment, report, etc.
    resource_id UUID,
    ip_address INET,
    user_agent TEXT,
    details JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_log(created_at DESC);

COMMENT ON TABLE audit_log IS 'Journal d''audit pour la traçabilité et la conformité RGPD';

-- =============================================================================
-- DONNÉES DE DÉMONSTRATION
-- =============================================================================

-- Utilisateur admin par défaut (mot de passe: Admin@123)
-- Hash BCrypt généré avec cost factor 12
WITH admin_insert AS (
    INSERT INTO users (email, password, first_name, last_name)
    VALUES (
        'admin@voltguard.io',
        '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.VTtYBKMYWn/Fwi',
        'Admin',
        'VoltGuard'
    ) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email -- Dummy update to return ID
    RETURNING id
)
INSERT INTO user_roles (user_id, role)
SELECT id, unnest(ARRAY['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'])
FROM admin_insert;

-- Utilisateur opérateur de démonstration (mot de passe: Operator@123)
WITH operator_insert AS (
    INSERT INTO users (email, password, first_name, last_name)
    VALUES (
        'operator@voltguard.io',
        '$2a$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.',
        'Jean',
        'Dupont'
    ) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
    RETURNING id
)
INSERT INTO user_roles (user_id, role)
SELECT id, unnest(ARRAY['OPERATOR', 'VIEWER'])
FROM operator_insert;

-- Équipements de démonstration
INSERT INTO equipment (equipment_id, name, type, location, status) VALUES
    ('TGBT-001', 'Tableau Général Basse Tension', 'switchboard', 'Bâtiment A - Sous-sol', 'online'),
    ('TRANSFO-001', 'Transformateur Principal 20kV/400V', 'transformer', 'Poste HTA', 'online'),
    ('UPS-001', 'Onduleur Salle Serveurs', 'ups', 'Datacenter - Salle 1', 'online'),
    ('MOTOR-001', 'Moteur Pompe Circuit Primaire', 'motor', 'Chaufferie', 'online'),
    ('MOTOR-002', 'Moteur Ventilation CTA', 'motor', 'Toiture', 'warning'),
    ('METER-001', 'Compteur Général', 'meter', 'TGBT', 'online'),
    ('METER-002', 'Compteur Éclairage', 'meter', 'TD Éclairage', 'online'),
    ('METER-003', 'Compteur Prises', 'meter', 'TD Prises', 'online')
ON CONFLICT (equipment_id) DO NOTHING;

-- =============================================================================
-- FONCTIONS UTILITAIRES
-- =============================================================================

-- Fonction de mise à jour automatique du timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers pour mise à jour automatique
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_equipment_updated_at
    BEFORE UPDATE ON equipment
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- MESSAGE DE FIN
-- =============================================================================

DO $$
BEGIN
    RAISE NOTICE '✅ Base de données VoltGuard initialisée avec succès !';
    RAISE NOTICE '📊 Tables créées : users, equipment, metrics, alerts, reports, audit_log';
    RAISE NOTICE '👤 Utilisateur admin créé : admin@voltguard.io';
END $$;

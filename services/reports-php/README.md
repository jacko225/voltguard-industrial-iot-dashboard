# VoltGuard Reports Service

Service de génération de rapports PDF et Excel pour la plateforme VoltGuard IoT.

## 🎯 Rôle

Génère des rapports professionnels à partir des données collectées :
- Rapports d'activité (journalier, hebdomadaire, mensuel)
- Rapports d'incident
- Exports de données (Excel, CSV)

## 🔌 Analogie Électricien

Comme le **bureau d'études** d'une installation électrique :

| Fonction | Équivalent |
|----------|------------|
| Rapport PDF | Rapport de contrôle Consuel |
| Export Excel | Tableau de mesures |
| Statistiques | Bilan énergétique |
| Archivage | Dossier technique |

## 🚀 Technologies

- **PHP 8.2** - Langage robuste et performant
- **Slim 4** - Micro-framework REST
- **TCPDF** - Génération PDF professionnelle
- **PhpSpreadsheet** - Export Excel/CSV
- **PostgreSQL** - Base de données
- **Monolog** - Logging

## 📁 Structure

```
services/reports-php/
├── public/
│   └── index.php           # Point d'entrée Slim
├── src/
│   ├── Controllers/
│   │   ├── ReportController.php
│   │   └── HealthController.php
│   ├── Services/
│   │   ├── PdfGenerator.php     # Génération PDF
│   │   └── ExcelGenerator.php   # Génération Excel
│   ├── Models/
│   │   ├── Database.php
│   │   └── ReportRepository.php
│   └── Templates/               # Templates PDF (futur)
├── config/
│   └── settings.php
├── storage/
│   ├── reports/            # Rapports générés
│   └── logs/               # Logs applicatifs
├── Dockerfile
├── composer.json
└── README.md
```

## 🔧 Développement

```bash
# Installation des dépendances
composer install

# Lancement du serveur de développement
composer start
# ou
php -S localhost:8082 -t public

# Linting
composer lint
```

## 🐳 Docker

```bash
# Build
docker build -t voltguard/reports:latest .

# Lancement
docker run -p 8082:8082 \
  -e DB_HOST=postgres \
  -e DB_PASSWORD=secret \
  -v ./storage:/app/storage \
  voltguard/reports:latest
```

## 📚 API Endpoints

### Santé

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/health` | Health check complet |
| GET | `/live` | Liveness probe (K8s) |
| GET | `/ready` | Readiness probe (K8s) |

### Rapports

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/reports` | Liste des rapports |
| POST | `/reports/generate` | Générer un rapport |
| POST | `/reports/incident` | Rapport d'incident |
| GET | `/reports/download/{file}` | Télécharger |
| GET | `/reports/stats` | Statistiques |

## 📄 Génération de Rapport

### Rapport d'activité

```bash
curl -X POST http://localhost:8082/reports/generate \
  -H "Content-Type: application/json" \
  -d '{
    "type": "weekly",
    "format": "pdf",
    "start_date": "2024-01-01",
    "end_date": "2024-01-07"
  }'
```

### Formats supportés

| Format | Extension | Description |
|--------|-----------|-------------|
| `pdf` | .pdf | Rapport formaté professionnel |
| `excel` | .xlsx | Tableur avec onglets |
| `csv` | .csv | Données brutes (UTF-8, ;) |

### Types de rapport

| Type | Description |
|------|-------------|
| `daily` | Rapport journalier |
| `weekly` | Rapport hebdomadaire |
| `monthly` | Rapport mensuel |
| `incident` | Rapport d'incident spécifique |
| `audit` | Rapport d'audit complet |

## 🛡️ Sécurité

- Utilisateur non-root dans Docker
- Validation des entrées
- Échappement des données dans les rapports
- Noms de fichiers sécurisés
- Rétention limitée (30 jours par défaut)

## ⚙️ Variables d'Environnement

| Variable | Description | Défaut |
|----------|-------------|--------|
| `APP_ENV` | Environnement | development |
| `APP_DEBUG` | Mode debug | true |
| `DB_HOST` | Hôte PostgreSQL | localhost |
| `DB_PORT` | Port PostgreSQL | 5432 |
| `DB_DATABASE` | Nom de la base | voltguard |
| `DB_USERNAME` | Utilisateur | voltguard |
| `DB_PASSWORD` | Mot de passe | - |
| `COMPANY_NAME` | Nom entreprise | VoltGuard Industries |

## 📈 Intégration Portfolio

Ce service démontre :

- **PHP moderne** : PHP 8.2, typage strict, PSR-4
- **Architecture MVC** : Controllers, Services, Models
- **Génération de documents** : PDF professionnel, Excel
- **Container Hardening** : Multi-stage, non-root
- **API REST** : Slim 4, JSON responses
- **Intégration DB** : PDO, Prepared Statements

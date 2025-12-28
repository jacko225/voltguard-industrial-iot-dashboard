# VoltGuard Analytics Service

Service d'analyse prédictive et détection d'anomalies pour la plateforme VoltGuard IoT.

## 🎯 Double Mission

### 📊 Optimisation Énergétique
Prédire la charge électrique pour anticiper les pics et optimiser la consommation.

### 🛡️ Cybersécurité Industrielle (IDS)
Détecter les anomalies suspectes pouvant indiquer une cyberattaque sur l'infrastructure.

## 🔌 Analogie Électricien

Ce service combine deux équipements essentiels :

| Fonction | Équipement Équivalent | Rôle |
|----------|----------------------|------|
| Prédiction | Analyseur de réseau | Mesure et anticipe les évolutions |
| Détection | Contrôleur d'isolement permanent | Détecte les dérives avant la panne |

## 🚀 Technologies

- **FastAPI** - Framework web moderne et performant
- **Pydantic** - Validation des données
- **Uvicorn** - Serveur ASGI haute performance
- **Python 3.11** - Version LTS

## 📁 Structure

```
services/analytics-python/
├── app/
│   ├── __init__.py
│   ├── main.py              # Application FastAPI
│   ├── config.py            # Configuration centralisée
│   ├── models/
│   │   ├── __init__.py
│   │   └── schemas.py       # Modèles Pydantic
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── prediction.py    # Endpoints prédiction
│   │   ├── anomaly.py       # Endpoints IDS
│   │   └── health.py        # Health checks
│   └── services/
│       ├── __init__.py
│       ├── prediction_service.py
│       └── anomaly_service.py
├── tests/
│   ├── test_prediction.py
│   └── test_anomaly.py
├── Dockerfile
├── requirements.txt
└── README.md
```

## 🔧 Développement

```bash
# Installation des dépendances
pip install -r requirements.txt

# Lancement en mode développement
python -m uvicorn app.main:app --reload --port 5000

# Lancement des tests
pytest tests/ -v
```

## 🐳 Docker

```bash
# Build de l'image
docker build -t voltguard/analytics:latest .

# Lancement du conteneur
docker run -p 5000:5000 voltguard/analytics:latest

# Mode sécurisé (lecture seule)
docker run --read-only --tmpfs /tmp -p 5000:5000 voltguard/analytics:latest
```

## 📚 API Documentation

Une fois le service lancé :
- **Swagger UI** : http://localhost:5000/docs
- **ReDoc** : http://localhost:5000/redoc
- **OpenAPI JSON** : http://localhost:5000/openapi.json

## 🔒 Endpoints Principaux

### Prédiction
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| POST | `/predict` | Prédire la charge |
| POST | `/predict/batch` | Prédictions en lot |
| GET | `/predict/stats` | Statistiques |

### Détection d'Anomalies
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| POST | `/anomaly/analyze` | Analyser une valeur |
| POST | `/anomaly/analyze-pattern` | Comparer des patterns |
| POST | `/anomaly/check-cyber` | Vérification cybersécurité |
| GET | `/anomaly/alerts` | Alertes récentes |
| POST | `/anomaly/simulate-attack` | Simulation (test) |

### Santé
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/health` | État du service |
| GET | `/ready` | Prêt pour le trafic |
| GET | `/live` | Vivant (heartbeat) |

## 🛡️ Scénarios de Détection Cyber

Le service peut détecter :

1. **Manipulation de compteurs** - Valeurs physiquement impossibles
2. **Sabotage industriel** - Pics de charge artificiels
3. **Attaques "low and slow"** - Déviation progressive des patterns
4. **Injection de données** - Valeurs incohérentes avec l'historique

## ⚙️ Variables d'Environnement

| Variable | Description | Défaut |
|----------|-------------|--------|
| `VOLTGUARD_PORT` | Port d'écoute | 5000 |
| `VOLTGUARD_DEBUG` | Mode debug | false |
| `VOLTGUARD_LOG_LEVEL` | Niveau de log | INFO |
| `VOLTGUARD_ANOMALY_THRESHOLD_STD` | Seuil Z-score | 2.5 |
| `VOLTGUARD_MAX_LOAD_THRESHOLD` | Seuil délestage (kW) | 500 |

## 📈 Intégration Portfolio

Ce service démontre :
- Développement Python moderne (FastAPI, Pydantic, async)
- Architecture microservices
- Containerisation sécurisée (non-root, multi-stage)
- Tests unitaires
- Documentation API automatique
- Concepts de cybersécurité industrielle (IDS)

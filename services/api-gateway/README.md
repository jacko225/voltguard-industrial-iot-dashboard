# VoltGuard API Gateway

Point d'entrée unifié et sécurisé pour la plateforme VoltGuard IoT.

## 🎯 Rôle

La Gateway centralise toutes les requêtes entrantes et les distribue vers les microservices appropriés.

## 🔌 Analogie Électricien

Comme le **TGBT (Tableau Général Basse Tension)** d'une installation :

| Fonction Gateway | Équivalent Électrique |
|-----------------|----------------------|
| Point d'entrée unique | Arrivée EDF |
| Rate Limiting | Disjoncteur de branchement |
| JWT Validation | Contrôle d'accès / Badge |
| Circuit Breaker | Disjoncteur différentiel |
| Routing | Répartiteur / Départs |
| Logging | Compteur / Télé-relève |

## 🚀 Technologies

- **Express.js** - Framework web Node.js
- **TypeScript** - Typage statique
- **Helmet** - Headers de sécurité HTTP
- **http-proxy-middleware** - Proxy vers les microservices
- **opossum** - Pattern Circuit Breaker
- **express-rate-limit** - Protection DDoS/brute-force
- **Winston** - Logging structuré

## 📁 Structure

```
services/api-gateway/
├── src/
│   ├── index.ts              # Point d'entrée Express
│   ├── config/
│   │   └── index.ts          # Configuration centralisée
│   ├── middleware/
│   │   ├── security.ts       # Helmet, CORS, Rate Limiting
│   │   └── auth.ts           # JWT validation, RBAC
│   ├── routes/
│   │   ├── health.ts         # Health checks, métriques
│   │   └── proxy.ts          # Proxy vers microservices
│   ├── services/
│   │   ├── circuitBreaker.ts # Pattern Circuit Breaker
│   │   └── healthAggregator.ts # Agrégation santé services
│   └── utils/
│       └── logger.ts         # Winston logger
├── Dockerfile
├── package.json
└── tsconfig.json
```

## 🔧 Développement

```bash
# Installation des dépendances
npm install

# Lancement en mode développement (hot reload)
npm run dev

# Build production
npm run build

# Lancement production
npm start
```

## 🐳 Docker

```bash
# Build de l'image
docker build -t voltguard/api-gateway:latest .

# Lancement
docker run -p 8080:8080 \
  -e JWT_SECRET=your-secret \
  -e AUTH_SERVICE_URL=http://auth:8081 \
  -e ANALYTICS_SERVICE_URL=http://analytics:5000 \
  voltguard/api-gateway:latest
```

## 📚 Endpoints

### Santé & Monitoring

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/health` | État agrégé de tous les services |
| GET | `/live` | Liveness probe (Kubernetes) |
| GET | `/ready` | Readiness probe (Kubernetes) |
| GET | `/metrics` | Métriques Prometheus |
| GET | `/health/circuits` | État des circuit breakers |

### Authentification (→ auth-service)

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| POST | `/api/auth/login` | ❌ | Connexion |
| POST | `/api/auth/register` | ❌ | Inscription |
| POST | `/api/auth/refresh` | ❌ | Rafraîchir token |
| GET | `/api/auth/me` | ✅ | Profil utilisateur |

### Analytics (→ analytics-service)

| Méthode | Endpoint | Auth | Rôle | Description |
|---------|----------|------|------|-------------|
| GET | `/api/analytics/health` | ❌ | - | Health check |
| POST | `/api/analytics/predict` | ✅ | * | Prédiction charge |
| POST | `/api/analytics/anomaly/analyze` | ✅ | OPERATOR+ | Détection anomalies |
| POST | `/api/analytics/anomaly/simulate-attack` | ✅ | ADMIN | Simulation (test) |

## 🛡️ Sécurité

### Headers HTTP (Helmet)
- Content-Security-Policy
- X-Frame-Options
- X-Content-Type-Options
- Strict-Transport-Security

### Rate Limiting
| Type | Limite | Fenêtre |
|------|--------|---------|
| Global | 100 req | 1 min |
| Auth | 10 req | 1 min |
| API | 60 req | 1 min |

### Circuit Breaker
- **Seuil**: 5 échecs consécutifs
- **Reset**: 30 secondes
- **États**: CLOSED → OPEN → HALF-OPEN → CLOSED

## ⚙️ Variables d'Environnement

| Variable | Description | Défaut |
|----------|-------------|--------|
| `PORT` | Port d'écoute | 8080 |
| `NODE_ENV` | Environnement | development |
| `JWT_SECRET` | Secret JWT | (dev only) |
| `CORS_ORIGINS` | Origins autorisées | localhost:3000 |
| `AUTH_SERVICE_URL` | URL service auth | localhost:8081 |
| `ANALYTICS_SERVICE_URL` | URL service analytics | localhost:5000 |
| `LOG_LEVEL` | Niveau de log | info |

## 📈 Intégration Portfolio

Cette gateway démontre :

- **Architecture microservices** : Point d'entrée unique (API Gateway pattern)
- **Sécurité** : JWT, Rate Limiting, Helmet, CORS
- **Résilience** : Circuit Breaker pattern (anti-cascade failure)
- **Observabilité** : Health aggregation, métriques Prometheus
- **DevOps** : Container hardening, health probes Kubernetes
- **TypeScript** : Typage strict, architecture clean

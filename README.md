<p align="center">
  <img src="docs/assets/voltguard-logo.svg" alt="VoltGuard Logo" width="200" />
</p>

<h1 align="center">VoltGuard</h1>
<h3 align="center">Industrial IoT & Security Dashboard</h3>

<p align="center">
  <strong>Cloud-native real-time monitoring platform for critical electrical infrastructure</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#deployment">Deployment</a> •
  <a href="#security">Security</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/kubernetes-326CE5?style=for-the-badge&logo=kubernetes&logoColor=white" alt="Kubernetes" />
  <img src="https://img.shields.io/badge/terraform-7B42BC?style=for-the-badge&logo=terraform&logoColor=white" alt="Terraform" />
  <img src="https://img.shields.io/badge/docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/react-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/typescript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/spring_boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot" />
  <img src="https://img.shields.io/badge/python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
</p>

<p align="center">
  <img src="https://img.shields.io/github/license/yourusername/voltguard?style=flat-square" alt="License" />
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square" alt="PRs Welcome" />
  <img src="https://img.shields.io/badge/security-hardened-blue?style=flat-square" alt="Security Hardened" />
</p>

---

## Overview

**VoltGuard** is an enterprise-grade, cloud-native platform designed for real-time monitoring of tertiary electrical installations. Built for critical environments where security, availability, and observability are non-negotiable.

This project serves as a **Full Stack / DevSecOps / Cloud Native** technical showcase, combining a polyglot backend, Terraform-driven Kubernetes infrastructure, and an industrial-grade real-time dashboard.

<p align="center">
  <img src="docs/assets/dashboard-preview.svg" alt="VoltGuard Dashboard" width="100%" />
</p>

### Why VoltGuard?

| Challenge | VoltGuard Solution |
|-----------|-------------------|
| Fragmented monitoring tools | Unified dashboard for all sites and circuits |
| Delayed anomaly detection | Real-time analytics with ML-powered alerts |
| Complex compliance reporting | Automated PDF audit reports |
| Security vulnerabilities | Security-by-design with threat modeling |
| Scaling difficulties | Kubernetes-native with auto-scaling |

---

## Features

### Real-Time Monitoring
- Live metrics: voltage, current, power, temperature
- Interactive site maps with circuit-level drill-down
- WebSocket-powered instant updates
- Customizable alerting thresholds

### Intelligent Analytics
- Anomaly detection (overconsumption, overheating, drift)
- Predictive consumption forecasting
- Risk scoring per installation
- Historical trend analysis

### Enterprise Security
- RBAC with fine-grained permissions
- Multi-tenant organization support
- Complete audit trail
- OAuth2/OIDC integration ready

### Compliance & Reporting
- Automated energy audit reports (PDF)
- Incident documentation
- Billing-ready consumption exports
- Regulatory compliance templates

---

## Architecture

### Global Architecture

The platform follows a microservices architecture deployed on Kubernetes, with each service handling a specific domain:

<p align="center">
  <img src="docs/assets/architecture-global.svg" alt="VoltGuard Global Architecture" width="100%" />
</p>

**Key Components:**
- **API Gateway (Node.js)**: Central entry point handling REST/WebSocket, rate limiting, and request routing
- **Auth & RBAC (Spring Boot)**: Enterprise-grade authentication with JWT and fine-grained permissions
- **Analytics Engine (Python)**: ML-powered anomaly detection and predictive analytics
- **Report Generator (PHP)**: PDF generation for audits, billing, and compliance

### Data Flow

```
Sensor Data ──▶ API Gateway ──▶ Event Processing ──▶ Analytics Engine ──▶ Dashboard
                    │                                      │
                    ▼                                      ▼
              Auth Service                          Alert System
                    │                                      │
                    ▼                                      ▼
              PostgreSQL                            Notifications
```

For detailed architecture documentation, see [`docs/architecture-overview.md`](docs/architecture-overview.md).

---

## Tech Stack

### Infrastructure & Cloud Native

| Technology | Purpose |
|------------|---------|
| **Terraform** | IaC for network, K8s cluster, databases, monitoring |
| **Kubernetes** | Container orchestration with HPA, RBAC, NetworkPolicies |
| **Docker** | Containerization of all services |
| **Vagrant** | Edge node / industrial server simulation |

### Backend (Polyglot Microservices)

| Service | Technology | Responsibility |
|---------|------------|----------------|
| **API Gateway** | Node.js + TypeScript | REST/WebSocket endpoints, IoT data ingestion |
| **Auth & RBAC** | Java + Spring Boot | Authentication, authorization, org management |
| **Analytics** | Python + FastAPI | Anomaly detection, forecasting, risk scoring |
| **Reporting** | PHP | PDF generation for audits, billing, incidents |

### Frontend

| Application | Technology | Purpose |
|-------------|------------|---------|
| **Dashboard** | React + TypeScript | Real-time monitoring, alerts, site maps |
| **Admin Console** | Vue.js / Angular | User management, equipment config, security profiles |

### DevSecOps

| Category | Tools |
|----------|-------|
| **CI/CD** | GitHub Actions with separate pipelines per service |
| **Container Security** | Trivy, Grype for image scanning |
| **Code Security** | SAST, SCA dependency scanning |
| **Secrets** | Kubernetes Secrets, HashiCorp Vault |
| **Monitoring** | Prometheus, Grafana, Alertmanager |

---

## Project Structure

```
voltguard-industrial-iot-dashboard/
│
├── backend/
│   ├── api-gateway-node/          # Node.js API Gateway
│   │   ├── src/
│   │   ├── test/
│   │   └── Dockerfile
│   │
│   ├── auth-rbac-java/            # Spring Boot Auth Service
│   │   ├── src/
│   │   └── Dockerfile
│   │
│   ├── analytics-python/          # Python Analytics Engine
│   │   ├── src/
│   │   ├── notebooks/             # Jupyter notebooks for ML experiments
│   │   └── Dockerfile
│   │
│   └── reporting-php/             # PHP Report Generator
│       ├── src/
│       ├── xampp-scripts/
│       └── Dockerfile
│
├── frontend/
│   ├── dashboard-react/           # React Dashboard
│   │   ├── src/
│   │   │   ├── components/
│   │   │   └── styles/
│   │   └── Dockerfile
│   │
│   └── admin-console-vue-or-angular/  # Admin Console
│       ├── src/
│       │   └── styles/
│       └── Dockerfile
│
├── infra/
│   ├── k8s/
│   │   ├── base/                  # Namespace, RBAC, Ingress, NetworkPolicies
│   │   └── services/              # Per-service K8s manifests
│   │
│   └── terraform/
│       ├── modules/               # Reusable TF modules
│       │   ├── k8s-cluster/
│       │   ├── network/
│       │   ├── database/
│       │   └── monitoring/
│       └── envs/                  # Environment-specific configs
│           ├── dev/
│           └── prod/
│
├── security/
│   ├── policies/                  # Security policies documentation
│   ├── threat-model/              # STRIDE threat modeling
│   └── scans/                     # Security scan reports
│
├── docs/
│   ├── architecture-overview.md
│   ├── api-contracts-openapi.yml
│   ├── sequence-diagrams.md
│   └── user-flows.md
│
├── dev-env/
│   ├── docker-compose.yml         # Local development environment
│   ├── Vagrantfile                # Edge node simulation
│   └── README.md
│
└── .github/
    └── workflows/
        ├── ci-backend.yml
        ├── ci-frontend.yml
        ├── ci-security-scan.yml
        └── cd-kubernetes.yml
```

---

## Getting Started

### Prerequisites

- **Git** 2.30+
- **Docker** 20.10+ & **Docker Compose** 2.0+
- **Node.js** 18+ (for local tooling)
- **Terraform** 1.5+ (for infrastructure provisioning)
- **kubectl** 1.27+ (for Kubernetes management)

### Quick Start (Local Development)

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/voltguard-industrial-iot-dashboard.git
cd voltguard-industrial-iot-dashboard

# 2. Start all services with Docker Compose
cd dev-env
docker-compose up -d

# 3. Access the applications
# Dashboard:     http://localhost:3000
# Admin Console: http://localhost:3001
# API Gateway:   http://localhost:8080
# API Docs:      http://localhost:8080/swagger
```

### Service-Specific Development

```bash
# API Gateway (Node.js)
cd backend/api-gateway-node
npm install
npm run dev

# Auth Service (Java)
cd backend/auth-rbac-java
./mvnw spring-boot:run

# Analytics Service (Python)
cd backend/analytics-python
pip install -r requirements.txt
uvicorn src.main:app --reload

# Dashboard (React)
cd frontend/dashboard-react
npm install
npm start
```

---

## Deployment

### Infrastructure Provisioning (Terraform)

```bash
# Initialize Terraform
cd infra/terraform/envs/dev
terraform init

# Preview changes
terraform plan

# Apply infrastructure
terraform apply
```

### Kubernetes Deployment

```bash
# Apply base configurations
kubectl apply -f infra/k8s/base/

# Deploy services
kubectl apply -f infra/k8s/services/

# Verify deployment
kubectl get pods -n voltguard
```

### CI/CD Pipeline

The project includes GitHub Actions workflows for:

| Workflow | Trigger | Actions |
|----------|---------|---------|
| `ci-backend.yml` | Push to `backend/**` | Lint, test, build, security scan |
| `ci-frontend.yml` | Push to `frontend/**` | Lint, test, build, lighthouse audit |
| `ci-security-scan.yml` | Push to `main`, weekly schedule | Trivy, Grype, SAST, SCA |
| `cd-kubernetes.yml` | Release tag | Build images, push to registry, deploy |

---

## Security

VoltGuard follows a **Security-by-Design** approach across the entire SDLC.

### Security Request Flow

Every request passes through multiple security layers before reaching the database:

<p align="center">
  <img src="docs/assets/security-flow.svg" alt="VoltGuard Security Flow" width="100%" />
</p>

### Security Measures

| Layer | Implementation |
|-------|----------------|
| **Network** | Kubernetes NetworkPolicies, namespace isolation |
| **Authentication** | JWT tokens, OAuth2/OIDC support, MFA ready |
| **Authorization** | RBAC with org/site/circuit level permissions |
| **Secrets** | Kubernetes Secrets, Vault integration |
| **Container** | Distroless base images, non-root users |
| **CI/CD** | Image scanning, dependency audit, SAST |

### Threat Model

The threat model follows the **STRIDE** methodology, addressing:

- **S**poofing: Device authentication, API key rotation
- **T**ampering: TLS encryption, data integrity checks
- **R**epudiation: Complete audit logging
- **I**nformation Disclosure: Encryption at rest and in transit
- **D**enial of Service: Rate limiting, resource quotas
- **E**levation of Privilege: Least privilege, RBAC

See [`security/threat-model/voltguard-threat-model.md`](security/threat-model/voltguard-threat-model.md) for details.

---

## API Documentation

API contracts are documented using OpenAPI 3.0 specification.

```yaml
# Example endpoint from api-contracts-openapi.yml
/api/v1/sites/{siteId}/metrics:
  get:
    summary: Get real-time metrics for a site
    parameters:
      - name: siteId
        in: path
        required: true
        schema:
          type: string
    responses:
      200:
        description: Current metrics
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SiteMetrics'
```

Full API documentation: [`docs/api-contracts-openapi.yml`](docs/api-contracts-openapi.yml)

---

## Monitoring & Observability

### Metrics Stack

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Services  │────▶│ Prometheus  │────▶│   Grafana   │
└─────────────┘     └─────────────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │ Alertmanager│
                    └─────────────┘
```

### Key Metrics

- **Business**: Active sites, alerts triggered, report generation time
- **Technical**: Request latency (p50, p95, p99), error rates, throughput
- **Infrastructure**: CPU/Memory usage, pod restarts, network I/O

---

## Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

```bash
# Fork and clone
git clone https://github.com/yourusername/voltguard-industrial-iot-dashboard.git

# Create feature branch
git checkout -b feature/amazing-feature

# Commit changes
git commit -m "feat: add amazing feature"

# Push and create PR
git push origin feature/amazing-feature
```

### Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation
- `refactor:` Code refactoring
- `test:` Tests
- `ci:` CI/CD changes
- `security:` Security improvements

---

## Roadmap

- [x] Project structure and architecture design
- [ ] API Gateway implementation (Node.js)
- [ ] Auth & RBAC service (Spring Boot)
- [ ] Analytics engine (Python)
- [ ] React dashboard MVP
- [ ] Kubernetes deployment manifests
- [ ] Terraform modules
- [ ] CI/CD pipelines
- [ ] Security scanning integration
- [ ] Admin console (Vue/Angular)
- [ ] PDF report generation (PHP)
- [ ] ML-based anomaly detection
- [ ] Mobile companion app

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## Acknowledgments

- Inspired by industrial electrical monitoring challenges
- Built with modern cloud-native best practices
- Security-first approach based on OWASP and NIST guidelines

---

<p align="center">
  <sub>Built with passion for industrial IoT and cloud-native technologies</sub>
</p>

<p align="center">
  <a href="#voltguard">Back to top</a>
</p>

# VoltGuard Architecture Overview

This document provides detailed architectural diagrams and explanations for the VoltGuard Industrial IoT platform.

## Table of Contents

- [Global Ecosystem](#global-ecosystem)
- [Authentication Flow](#authentication-flow---secure-by-design)
- [Real-Time Data Pipeline](#real-time-data-pipeline)
- [Service Communication Matrix](#service-communication-matrix)
- [Kubernetes Deployment Topology](#kubernetes-deployment-topology)

---

## Global Ecosystem

This diagram shows how all VoltGuard microservices and infrastructure components work together within the Kubernetes cluster.

```mermaid
graph TD
    subgraph Public_Internet [Zone Publique - Internet]
        User((Utilisateur))
        Admin((Administrateur))
        IoT[/Capteurs IoT/]
    end

    subgraph K8s_Cluster [Cluster Kubernetes - Provisionné par Terraform]
        direction TB

        subgraph Ingress_Layer [Edge Layer]
            WAF[WAF / Rate Limiter]
            Ingress[NGINX Ingress Controller]
        end

        subgraph Frontend_Layer [Frontend Layer - TypeScript/SCSS]
            Dashboard[Dashboard React<br/>Real-time Monitoring]
            AdminConsole[Console Admin Vue.js<br/>User Management]
        end

        subgraph Service_Mesh [Service Layer - Polyglot Backend]
            Gateway[API Gateway<br/>Node.js + TypeScript<br/>:8080]
            Auth[Auth & RBAC<br/>Java Spring Boot<br/>:8081]
            Analytics[Analytics Engine<br/>Python + FastAPI<br/>:8082]
            Reports[Report Generator<br/>PHP + Laravel<br/>:8083]
        end

        subgraph Data_Layer [Data Layer - Persistence]
            PostgreSQL[(PostgreSQL<br/>Users, Orgs, Sites)]
            TimescaleDB[(TimescaleDB<br/>Time-series Metrics)]
            Redis[(Redis<br/>Cache + Pub/Sub)]
            RabbitMQ[(RabbitMQ<br/>Event Queue)]
        end

        subgraph Observability [Observability Stack]
            Prometheus[Prometheus]
            Grafana[Grafana]
            Alertmanager[Alertmanager]
        end
    end

    %% External connections
    User --> WAF
    Admin --> WAF
    IoT -->|MQTT/WebSocket| WAF
    WAF --> Ingress

    %% Ingress routing
    Ingress --> Dashboard
    Ingress --> AdminConsole
    Ingress --> Gateway

    %% Frontend to Backend
    Dashboard -->|REST/WS| Gateway
    AdminConsole -->|REST| Gateway

    %% Service communication
    Gateway -->|gRPC| Auth
    Gateway -->|gRPC| Analytics
    Gateway -->|gRPC| Reports
    Gateway -->|Publish| RabbitMQ

    %% Auth flows
    Auth --> PostgreSQL
    Auth --> Redis

    %% Analytics flows
    Analytics --> TimescaleDB
    Analytics --> Redis
    Analytics -->|Subscribe| RabbitMQ

    %% Reports flows
    Reports --> PostgreSQL
    Reports --> TimescaleDB

    %% Observability
    Gateway -.->|metrics| Prometheus
    Auth -.->|metrics| Prometheus
    Analytics -.->|metrics| Prometheus
    Reports -.->|metrics| Prometheus
    Prometheus --> Grafana
    Prometheus --> Alertmanager

    %% Styling
    classDef frontend fill:#61dafb,stroke:#000,color:#000
    classDef node fill:#68a063,stroke:#000,color:#fff
    classDef java fill:#f89820,stroke:#000,color:#000
    classDef python fill:#4b8bbe,stroke:#000,color:#fff
    classDef php fill:#8993be,stroke:#000,color:#fff
    classDef database fill:#336791,stroke:#000,color:#fff
    classDef cache fill:#dc382d,stroke:#000,color:#fff
    classDef queue fill:#ff6600,stroke:#000,color:#fff

    class Dashboard,AdminConsole frontend
    class Gateway node
    class Auth java
    class Analytics python
    class Reports php
    class PostgreSQL,TimescaleDB database
    class Redis cache
    class RabbitMQ queue
```

### Component Responsibilities

| Component | Technology | Responsibility |
|-----------|------------|----------------|
| **WAF** | Cloud-native / NGINX ModSecurity | DDoS protection, rate limiting, IP filtering |
| **Ingress** | NGINX Ingress Controller | TLS termination, routing, load balancing |
| **Dashboard** | React + TypeScript | Real-time monitoring UI, alerts visualization |
| **Admin Console** | Vue.js + TypeScript | User/org management, configuration |
| **API Gateway** | Node.js + Express + TypeScript | Request routing, validation, WebSocket handling |
| **Auth & RBAC** | Java + Spring Boot + Spring Security | JWT auth, permissions, organization management |
| **Analytics** | Python + FastAPI + scikit-learn | Anomaly detection, forecasting, risk scoring |
| **Reports** | PHP + Laravel + DomPDF | PDF generation, audit reports, billing exports |

---

## Authentication Flow - Secure by Design

This sequence diagram demonstrates the complete authentication flow, proving mastery of token-based auth and secure inter-service communication.

```mermaid
sequenceDiagram
    autonumber
    participant U as Utilisateur
    participant R as React Frontend
    participant G as Node.js Gateway
    participant A as Java Auth Service
    participant C as Redis Cache
    participant D as PostgreSQL

    Note over U,D: Phase 1: Login Request
    U->>R: Saisie Identifiants (email/password)
    R->>R: Client-side validation
    R->>G: POST /api/v1/auth/login<br/>(HTTPS + CSRF Token)

    Note over G: Input sanitization<br/>Rate limit check
    G->>A: Forward credentials<br/>(Internal mTLS)

    Note over A,D: Phase 2: Credential Verification
    A->>D: SELECT user WHERE email = ?
    D-->>A: User record (hashed password)
    A->>A: BCrypt.verify(password, hash)

    alt Invalid Credentials
        A-->>G: 401 Unauthorized
        G-->>R: Error Response
        R-->>U: "Invalid credentials"
    end

    Note over A,C: Phase 3: Token Generation
    A->>A: Generate JWT (RS256 signed)<br/>Claims: userId, orgId, roles, permissions
    A->>A: Generate Refresh Token (opaque)
    A->>C: Store refresh token<br/>TTL: 7 days
    A->>D: Log authentication event<br/>(audit trail)

    A-->>G: JWT + Refresh Token

    Note over G,R: Phase 4: Secure Cookie Setup
    G-->>R: Set-Cookie: access_token<br/>(HttpOnly, Secure, SameSite=Strict)<br/>Set-Cookie: refresh_token<br/>(HttpOnly, Secure, Path=/api/v1/auth)

    R-->>U: Redirect to Dashboard

    Note over U,D: Phase 5: Authenticated Request
    U->>R: Access protected resource
    R->>G: GET /api/v1/sites<br/>(Cookie: access_token)
    G->>G: Extract & validate JWT
    G->>A: Verify permissions for resource
    A->>C: Check token not revoked
    C-->>A: Token valid
    A-->>G: Authorized (permissions payload)
    G->>G: Apply RBAC filter
    G-->>R: 200 OK + filtered data
    R-->>U: Display sites
```

### Security Measures Applied

| Step | Security Control | Purpose |
|------|------------------|---------|
| 1 | HTTPS + HSTS | Encrypt data in transit |
| 2 | CSRF Token | Prevent cross-site request forgery |
| 3 | Rate Limiting | Prevent brute force attacks |
| 4 | mTLS | Secure service-to-service communication |
| 5 | BCrypt (cost=12) | Secure password hashing |
| 6 | RS256 JWT | Asymmetric signing (public key verification) |
| 7 | HttpOnly Cookies | Prevent XSS token theft |
| 8 | SameSite=Strict | Prevent CSRF attacks |
| 9 | Token Revocation List | Enable immediate logout |
| 10 | Audit Logging | Non-repudiation & compliance |

---

## Real-Time Data Pipeline

This diagram shows how IoT sensor data flows through the system to reach the dashboard in real-time.

```mermaid
flowchart LR
    subgraph Edge [Edge Layer]
        S1[/Sensor 1<br/>Voltage/]
        S2[/Sensor 2<br/>Current/]
        S3[/Sensor 3<br/>Temperature/]
        Collector[Edge Collector]
    end

    subgraph Ingestion [Data Ingestion]
        MQTT[MQTT Broker]
        WS[WebSocket Server<br/>Node.js]
    end

    subgraph Processing [Stream Processing]
        Validator[Data Validator]
        Enricher[Data Enricher<br/>Add metadata]
        Queue[(RabbitMQ<br/>Event Queue)]
    end

    subgraph Analytics [Analytics Engine]
        Anomaly[Anomaly Detector<br/>Python ML]
        Forecast[Forecasting<br/>Time-series]
        Risk[Risk Scorer]
    end

    subgraph Storage [Storage Layer]
        TSDB[(TimescaleDB<br/>Metrics)]
        Cache[(Redis<br/>Latest Values)]
    end

    subgraph Delivery [Real-Time Delivery]
        PubSub[Redis Pub/Sub]
        SSE[Server-Sent Events]
        Dashboard[React Dashboard]
    end

    S1 & S2 & S3 --> Collector
    Collector -->|MQTT| MQTT
    MQTT --> WS
    Collector -->|WebSocket| WS

    WS --> Validator
    Validator --> Enricher
    Enricher --> Queue
    Enricher --> Cache
    Enricher --> TSDB

    Queue --> Anomaly
    Queue --> Forecast
    Anomaly --> Risk

    Risk -->|Alert| PubSub
    Forecast -->|Prediction| PubSub
    Cache --> PubSub

    PubSub --> SSE
    SSE --> Dashboard

    style Anomaly fill:#ff6b35,stroke:#000,color:#fff
    style Risk fill:#ff1744,stroke:#000,color:#fff
    style Dashboard fill:#61dafb,stroke:#000,color:#000
```

### Data Flow Metrics

| Stage | Latency Target | Throughput |
|-------|----------------|------------|
| Sensor → Edge Collector | < 10ms | 1000 msg/s per collector |
| Edge → Ingestion | < 50ms | 10,000 msg/s |
| Ingestion → Storage | < 100ms | 50,000 writes/s |
| Alert Detection | < 500ms | Real-time |
| Storage → Dashboard | < 200ms | WebSocket push |

---

## Service Communication Matrix

```mermaid
graph TB
    subgraph Legend
        L1[Sync REST/gRPC]
        L2[Async Message Queue]
        L3[Cache/Pub-Sub]
    end

    subgraph Services
        GW[API Gateway]
        AUTH[Auth Service]
        ANA[Analytics]
        REP[Reports]
    end

    subgraph Data
        PG[(PostgreSQL)]
        TS[(TimescaleDB)]
        RD[(Redis)]
        MQ[(RabbitMQ)]
    end

    GW ==>|gRPC| AUTH
    GW ==>|gRPC| ANA
    GW ==>|gRPC| REP

    GW -.->|Publish| MQ
    ANA -.->|Subscribe| MQ
    REP -.->|Subscribe| MQ

    AUTH -->|R/W| PG
    AUTH -->|Cache| RD

    ANA -->|R/W| TS
    ANA -->|Cache| RD

    REP -->|Read| PG
    REP -->|Read| TS

    style GW fill:#68a063,color:#fff
    style AUTH fill:#f89820,color:#000
    style ANA fill:#4b8bbe,color:#fff
    style REP fill:#8993be,color:#fff
```

### Protocol Details

| Source | Target | Protocol | Port | Auth |
|--------|--------|----------|------|------|
| Gateway | Auth | gRPC + mTLS | 8081 | Service Account |
| Gateway | Analytics | gRPC + mTLS | 8082 | Service Account |
| Gateway | Reports | gRPC + mTLS | 8083 | Service Account |
| Gateway | RabbitMQ | AMQP + TLS | 5672 | Credentials |
| Auth | PostgreSQL | PostgreSQL + TLS | 5432 | Credentials |
| Analytics | TimescaleDB | PostgreSQL + TLS | 5433 | Credentials |
| All | Redis | Redis + TLS | 6379 | Password |

---

## Kubernetes Deployment Topology

```mermaid
graph TB
    subgraph Namespace_Voltguard [Namespace: voltguard]
        subgraph Deployments
            D1[Deployment<br/>api-gateway<br/>replicas: 3]
            D2[Deployment<br/>auth-service<br/>replicas: 2]
            D3[Deployment<br/>analytics<br/>replicas: 2]
            D4[Deployment<br/>reports<br/>replicas: 1]
            D5[Deployment<br/>dashboard<br/>replicas: 2]
        end

        subgraph Services
            S1[Service<br/>api-gateway-svc<br/>ClusterIP]
            S2[Service<br/>auth-svc<br/>ClusterIP]
            S3[Service<br/>analytics-svc<br/>ClusterIP]
            S4[Service<br/>reports-svc<br/>ClusterIP]
            S5[Service<br/>dashboard-svc<br/>ClusterIP]
        end

        subgraph HPA [Horizontal Pod Autoscalers]
            H1[HPA: api-gateway<br/>min:3, max:10<br/>CPU: 70%]
            H2[HPA: analytics<br/>min:2, max:5<br/>CPU: 80%]
        end

        subgraph ConfigMaps
            CM1[ConfigMap<br/>app-config]
            CM2[ConfigMap<br/>nginx-config]
        end

        subgraph Secrets
            SEC1[Secret<br/>db-credentials]
            SEC2[Secret<br/>jwt-keys]
            SEC3[Secret<br/>api-keys]
        end
    end

    subgraph Namespace_Data [Namespace: voltguard-data]
        PG[StatefulSet<br/>postgresql<br/>replicas: 1]
        TS[StatefulSet<br/>timescaledb<br/>replicas: 1]
        RD[StatefulSet<br/>redis<br/>replicas: 3]
    end

    subgraph Namespace_Monitoring [Namespace: monitoring]
        PROM[Deployment<br/>prometheus]
        GRAF[Deployment<br/>grafana]
    end

    D1 --> S1
    D2 --> S2
    D3 --> S3
    D4 --> S4
    D5 --> S5

    H1 -.-> D1
    H2 -.-> D3

    S1 --> S2
    S1 --> S3
    S1 --> S4

    S2 --> PG
    S3 --> TS
    S3 --> RD

    style D1 fill:#68a063,color:#fff
    style D2 fill:#f89820,color:#000
    style D3 fill:#4b8bbe,color:#fff
    style D4 fill:#8993be,color:#fff
    style D5 fill:#61dafb,color:#000
```

### Resource Quotas

| Namespace | CPU Request | CPU Limit | Memory Request | Memory Limit |
|-----------|-------------|-----------|----------------|--------------|
| voltguard | 4 cores | 8 cores | 8Gi | 16Gi |
| voltguard-data | 2 cores | 4 cores | 8Gi | 16Gi |
| monitoring | 1 core | 2 cores | 2Gi | 4Gi |

---

## Network Policies

```mermaid
graph LR
    subgraph Internet
        EXT((External))
    end

    subgraph Ingress_NS [ingress-nginx]
        ING[Ingress Controller]
    end

    subgraph Voltguard_NS [voltguard]
        FE[Frontend Pods]
        GW[Gateway Pods]
        BE[Backend Pods]
    end

    subgraph Data_NS [voltguard-data]
        DB[Database Pods]
    end

    EXT -->|443| ING
    ING -->|80| FE
    ING -->|8080| GW
    FE -->|8080| GW
    GW -->|8081-8083| BE
    BE -->|5432,6379| DB

    linkStyle 0 stroke:#00c853,stroke-width:2px
    linkStyle 1 stroke:#00c853,stroke-width:2px
    linkStyle 2 stroke:#00c853,stroke-width:2px
    linkStyle 3 stroke:#00d4ff,stroke-width:2px
    linkStyle 4 stroke:#ff6b35,stroke-width:2px
    linkStyle 5 stroke:#ff6b35,stroke-width:2px
```

### Policy Rules

| Policy Name | From | To | Ports | Action |
|-------------|------|-----|-------|--------|
| `allow-ingress-frontend` | ingress-nginx | voltguard/frontend | 80 | Allow |
| `allow-ingress-gateway` | ingress-nginx | voltguard/gateway | 8080 | Allow |
| `allow-frontend-gateway` | voltguard/frontend | voltguard/gateway | 8080 | Allow |
| `allow-gateway-backend` | voltguard/gateway | voltguard/backend | 8081-8083 | Allow |
| `allow-backend-data` | voltguard/backend | voltguard-data/* | 5432,6379 | Allow |
| `default-deny-all` | * | * | * | Deny |

---

## Related Documentation

- [API Contracts (OpenAPI)](./api-contracts-openapi.yml)
- [Sequence Diagrams](./sequence-diagrams.md)
- [User Flows](./user-flows.md)
- [Threat Model](../security/threat-model/voltguard-threat-model.md)

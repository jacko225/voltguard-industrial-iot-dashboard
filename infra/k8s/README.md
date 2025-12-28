# VoltGuard Kubernetes Manifests

This directory contains all Kubernetes manifests for deploying the VoltGuard platform.

## Security-First Architecture

```
┌────────────────────────────────────────────────────────────────────────────────┐
│                              KUBERNETES CLUSTER                                 │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │                         INGRESS CONTROLLER                               │   │
│  │                    (TLS Termination, Rate Limiting)                      │   │
│  └──────────────────────────────┬──────────────────────────────────────────┘   │
│                                 │                                               │
│  ┌──────────────────────────────┼──────────────────────────────────────────┐   │
│  │              NAMESPACE: voltguard (Application Layer)                    │   │
│  │  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐   ┌───────────┐  │   │
│  │  │  Dashboard  │    │    Admin    │    │ API Gateway │   │    ...    │  │   │
│  │  │   (React)   │    │   (Vue.js)  │    │  (Node.js)  │   │           │  │   │
│  │  └──────┬──────┘    └──────┬──────┘    └──────┬──────┘   └───────────┘  │   │
│  │         │                  │                  │                          │   │
│  │         │                  │                  │  NetworkPolicy           │   │
│  │         └──────────────────┴──────────────────┤  ══════════════          │   │
│  │                                               │  Frontend ──✓──▶ Gateway │   │
│  │                    ┌──────────────────────────┴───┐  Gateway ──✓──▶ Auth │   │
│  │                    │                              │  Gateway ──✗──▶ DB   │   │
│  │         ┌──────────┴──────────┬──────────────────┐│                      │   │
│  │         ▼                     ▼                  ▼│                      │   │
│  │  ┌─────────────┐       ┌─────────────┐    ┌─────────────┐               │   │
│  │  │    Auth     │       │  Analytics  │    │  Reporting  │               │   │
│  │  │   (Java)    │       │  (Python)   │    │    (PHP)    │               │   │
│  │  └──────┬──────┘       └──────┬──────┘    └──────┬──────┘               │   │
│  │         │                     │                  │                       │   │
│  └─────────┼─────────────────────┼──────────────────┼───────────────────────┘   │
│            │                     │                  │                           │
│            │  NetworkPolicy: Only backend services can access data layer        │
│            │                                                                    │
│  ┌─────────┼─────────────────────┼──────────────────┼───────────────────────┐   │
│  │         ▼                     ▼                  ▼                       │   │
│  │              NAMESPACE: voltguard-data (Data Layer - ISOLATED)           │   │
│  │                                                                          │   │
│  │  ┌──────────────────┐              ┌──────────────────┐                  │   │
│  │  │   PostgreSQL     │              │      Redis       │                  │   │
│  │  │  (StatefulSet)   │              │   (Deployment)   │                  │   │
│  │  │   + PVC 20Gi     │              │                  │                  │   │
│  │  └──────────────────┘              └──────────────────┘                  │   │
│  │                                                                          │   │
│  │   ⚠️ NO DIRECT ACCESS FROM FRONTEND OR INGRESS - DEFENSE IN DEPTH       │   │
│  └──────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

## Directory Structure

```
k8s/
├── base/                           # Foundation manifests
│   ├── 00-namespace.yaml           # Namespace isolation + ResourceQuotas
│   ├── 01-rbac.yaml                # Service Accounts, Roles, RoleBindings
│   ├── 02-network-policies.yaml    # Micro-segmentation (CRITICAL!)
│   └── 03-ingress.yaml             # Ingress rules + TLS
│
├── services/
│   ├── api-gateway/
│   │   └── deployment.yaml         # Node.js Gateway + HPA + PDB
│   │
│   ├── auth-service/
│   │   └── deployment.yaml         # Java Spring Boot Auth
│   │
│   ├── analytics/
│   │   └── deployment.yaml         # Python FastAPI Analytics
│   │
│   ├── reporting/
│   │   └── deployment.yaml         # PHP Report Generator
│   │
│   ├── frontend/
│   │   └── deployment.yaml         # React Dashboard + Admin Console
│   │
│   └── database/
│       └── postgres-statefulset.yaml  # PostgreSQL + Redis
│
└── README.md                       # This file
```

## Security Highlights

### 1. Namespace Isolation
```yaml
# Two namespaces with strict separation
voltguard:       # Application services
voltguard-data:  # Databases (maximum isolation)
```

### 2. RBAC - Least Privilege Principle
```
┌─────────────────┬────────────────┬─────────────────┬───────────────────┐
│    Service      │  ConfigMaps    │    Secrets      │   DB Credentials  │
├─────────────────┼────────────────┼─────────────────┼───────────────────┤
│ API Gateway     │      ✅        │       ❌        │        ❌         │
│ Dashboard       │      ✅        │       ❌        │        ❌         │
│ Auth Service    │      ✅        │   ✅ (auth)     │        ✅         │
│ Analytics       │      ✅        │       ❌        │        ✅         │
│ Reporting       │      ✅        │   ✅ (S3)       │        ✅         │
└─────────────────┴────────────────┴─────────────────┴───────────────────┘
```

### 3. Network Policies - Defense in Depth
```
CRITICAL RULE: Frontend CANNOT access Database directly!

┌─────────────────────────────────────────────────────────────────┐
│                    WHO CAN TALK TO WHOM?                        │
├──────────────┬─────────┬─────────┬───────────┬─────────────────┤
│ FROM \ TO    │ Gateway │  Auth   │ Analytics │   PostgreSQL    │
├──────────────┼─────────┼─────────┼───────────┼─────────────────┤
│ Ingress      │   ✅    │   ❌    │    ❌     │      ❌         │
│ Frontend     │   ✅    │   ❌    │    ❌     │      ❌         │
│ Gateway      │    -    │   ✅    │    ✅     │      ❌         │
│ Auth         │   ❌    │    -    │    ❌     │      ✅         │
│ Analytics    │   ❌    │   ❌    │     -     │      ✅         │
└──────────────┴─────────┴─────────┴───────────┴─────────────────┘
```

### 4. Container Security
- `runAsNonRoot: true` - No root containers
- `readOnlyRootFilesystem: true` - Immutable containers
- `allowPrivilegeEscalation: false` - No privilege escalation
- `capabilities.drop: ALL` - Drop all Linux capabilities
- `seccompProfile: RuntimeDefault` - Seccomp protection

## Deployment Order

```bash
# 1. Create namespaces and quotas
kubectl apply -f base/00-namespace.yaml

# 2. Setup RBAC (Service Accounts, Roles)
kubectl apply -f base/01-rbac.yaml

# 3. Apply Network Policies (BEFORE deploying services!)
kubectl apply -f base/02-network-policies.yaml

# 4. Deploy data layer first
kubectl apply -f services/database/

# 5. Deploy backend services
kubectl apply -f services/auth-service/
kubectl apply -f services/analytics/
kubectl apply -f services/reporting/
kubectl apply -f services/api-gateway/

# 6. Deploy frontend
kubectl apply -f services/frontend/

# 7. Configure ingress
kubectl apply -f base/03-ingress.yaml
```

## One-liner for full deployment

```bash
kubectl apply -f base/ && \
kubectl apply -f services/database/ && \
sleep 30 && \
kubectl apply -f services/
```

## Verification Commands

```bash
# Check all pods
kubectl get pods -n voltguard
kubectl get pods -n voltguard-data

# Check network policies
kubectl get networkpolicies -n voltguard
kubectl get networkpolicies -n voltguard-data

# Check RBAC
kubectl get serviceaccounts -n voltguard
kubectl get roles -n voltguard
kubectl get rolebindings -n voltguard

# Test network policy (should fail!)
kubectl exec -it deployment/dashboard -n voltguard -- \
  nc -zv postgresql.voltguard-data.svc.cluster.local 5432
# Expected: Connection refused (blocked by NetworkPolicy)

# Test allowed connection (should work)
kubectl exec -it deployment/auth-service -n voltguard -- \
  nc -zv postgresql.voltguard-data.svc.cluster.local 5432
# Expected: Connection succeeded
```

## Cost Optimization

| Resource | Dev | Production |
|----------|-----|------------|
| API Gateway replicas | 1 | 3 |
| Auth Service replicas | 1 | 2 |
| Node pool | SPOT | ON_DEMAND |
| PostgreSQL storage | 20Gi | 100Gi |

## Related Documentation

- [Terraform Infrastructure](../terraform/README.md)
- [Architecture Overview](../../docs/architecture-overview.md)
- [Security Policies](../../security/policies/)

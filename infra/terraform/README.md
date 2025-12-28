# VoltGuard Infrastructure - Terraform

This directory contains the Infrastructure as Code (IaC) for the VoltGuard platform using Terraform and AWS.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              AWS Cloud (eu-west-3)                           │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                         VPC (10.0.0.0/16)                               │ │
│  │                                                                         │ │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐         │ │
│  │  │  Public Subnet  │  │  Public Subnet  │  │  Public Subnet  │         │ │
│  │  │   AZ-a (10.0.64)│  │   AZ-b (10.0.80)│  │   AZ-c (10.0.96)│         │ │
│  │  │   ┌─────────┐   │  │   ┌─────────┐   │  │   ┌─────────┐   │         │ │
│  │  │   │   NAT   │   │  │   │   NAT   │   │  │   │   NAT   │   │         │ │
│  │  │   │ Gateway │   │  │   │ Gateway │   │  │   │ Gateway │   │         │ │
│  │  │   └─────────┘   │  │   └─────────┘   │  │   └─────────┘   │         │ │
│  │  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘         │ │
│  │           │                    │                    │                   │ │
│  │  ┌────────▼────────┐  ┌────────▼────────┐  ┌────────▼────────┐         │ │
│  │  │ Private Subnet  │  │ Private Subnet  │  │ Private Subnet  │         │ │
│  │  │   AZ-a (10.0.0) │  │   AZ-b (10.0.16)│  │   AZ-c (10.0.32)│         │ │
│  │  │                 │  │                 │  │                 │         │ │
│  │  │  ┌───────────────────────────────────────────────────┐   │         │ │
│  │  │  │              EKS Cluster (voltguard)              │   │         │ │
│  │  │  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐  │   │         │ │
│  │  │  │  │API GW   │ │  Auth   │ │Analytics│ │ Reports │  │   │         │ │
│  │  │  │  │ Node.js │ │  Java   │ │ Python  │ │   PHP   │  │   │         │ │
│  │  │  │  └─────────┘ └─────────┘ └─────────┘ └─────────┘  │   │         │ │
│  │  │  └───────────────────────────────────────────────────┘   │         │ │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────┘         │ │
│  │                                                                         │ │
│  │  ┌─────────────────────────────────────────────────────────────┐       │ │
│  │  │                    Database Subnets                          │       │ │
│  │  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │       │ │
│  │  │  │  PostgreSQL  │  │ TimescaleDB  │  │    Redis     │       │       │ │
│  │  │  │    (RDS)     │  │   (future)   │  │ (ElastiCache)│       │       │ │
│  │  │  └──────────────┘  └──────────────┘  └──────────────┘       │       │ │
│  │  └─────────────────────────────────────────────────────────────┘       │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                       │
│  │ S3 (Reports) │  │Secrets Mgr   │  │ CloudWatch   │                       │
│  └──────────────┘  └──────────────┘  └──────────────┘                       │
└──────────────────────────────────────────────────────────────────────────────┘
```

## Directory Structure

```
terraform/
├── main.tf                 # Root module - all infrastructure components
├── variables.tf            # Input variables definition
├── outputs.tf              # Output values
├── terraform.tfvars.example # Example configuration (copy to terraform.tfvars)
├── README.md               # This file
│
└── envs/                   # Environment-specific configurations
    ├── dev/
    │   └── main.tf         # Development environment
    └── prod/
        └── main.tf         # Production environment (HA, WAF, monitoring)
```

## Components Provisioned

| Component | Service | Purpose |
|-----------|---------|---------|
| **VPC** | Amazon VPC | Isolated network with public/private/database subnets |
| **EKS** | Amazon EKS | Kubernetes cluster for microservices |
| **RDS** | Amazon RDS PostgreSQL | Primary database for users, orgs, configurations |
| **ElastiCache** | Amazon ElastiCache Redis | Session cache, pub/sub, rate limiting |
| **S3** | Amazon S3 | Report storage with lifecycle policies |
| **Secrets Manager** | AWS Secrets Manager | Secure credential storage |
| **CloudWatch** | Amazon CloudWatch | Logs, metrics, alarms |
| **WAF** | AWS WAF (prod only) | Web Application Firewall |

## Prerequisites

1. **AWS CLI** configured with appropriate credentials
   ```bash
   aws configure
   ```

2. **Terraform** >= 1.5.0
   ```bash
   terraform version
   ```

3. **kubectl** for Kubernetes management
   ```bash
   kubectl version --client
   ```

## Quick Start

### Development Environment

```bash
# Navigate to dev environment
cd envs/dev

# Initialize Terraform
terraform init

# Preview changes
terraform plan

# Apply infrastructure
terraform apply

# Configure kubectl
aws eks update-kubeconfig --region eu-west-3 --name voltguard-cluster-dev
```

### Production Environment

```bash
# Navigate to prod environment
cd envs/prod

# Create S3 backend bucket first (one-time setup)
aws s3 mb s3://voltguard-terraform-state --region eu-west-3
aws dynamodb create-table \
  --table-name voltguard-terraform-locks \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region eu-west-3

# Initialize with backend
terraform init

# Apply with production values
terraform apply
```

## Configuration

### Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `project_name` | Project name prefix | `voltguard` |
| `environment` | Environment (dev/staging/prod) | `dev` |
| `aws_region` | AWS region | `eu-west-3` |
| `vpc_cidr` | VPC CIDR block | `10.0.0.0/16` |
| `kubernetes_version` | EKS Kubernetes version | `1.28` |
| `node_instance_types` | EC2 instance types for nodes | `["t3.medium"]` |
| `db_instance_class` | RDS instance class | `db.t3.micro` |
| `redis_node_type` | ElastiCache node type | `cache.t3.micro` |

### Cost Estimation

| Environment | Monthly Cost (Estimate) |
|-------------|------------------------|
| **Dev** (minimal) | ~$100-150 |
| **Prod** (HA) | ~$500-800 |

> Note: Costs vary by usage. Use AWS Cost Explorer for accurate estimates.

## Security Features

### Network Security
- VPC with public/private subnet isolation
- NAT Gateways for outbound internet access
- Security Groups restricting access between components
- No direct database access from internet

### Access Control
- EKS RBAC integration with AWS IAM
- IRSA (IAM Roles for Service Accounts)
- Secrets Manager for credential management
- KMS encryption for data at rest

### Production Extras
- AWS WAF with rate limiting and managed rules
- Multi-AZ deployment for high availability
- Enhanced monitoring and alerting
- Deletion protection enabled

## Outputs

After `terraform apply`, you'll get:

```
eks_cluster_name         = "voltguard-cluster-dev"
eks_configure_kubectl    = "aws eks update-kubeconfig --region eu-west-3 --name voltguard-cluster-dev"
rds_endpoint            = "voltguard-postgresql-dev.xxx.eu-west-3.rds.amazonaws.com:5432"
redis_endpoint          = "voltguard-redis-dev.xxx.cache.amazonaws.com"
reports_bucket_name     = "voltguard-reports-dev-123456789012"
app_secrets_arn         = "arn:aws:secretsmanager:eu-west-3:123456789012:secret:voltguard/app-secrets/dev"
```

## Destroying Infrastructure

```bash
# WARNING: This will delete all resources!
terraform destroy

# For production, you may need to:
# 1. Disable deletion protection on RDS
# 2. Empty S3 buckets first
```

## Troubleshooting

### Common Issues

1. **EKS cluster not accessible**
   ```bash
   # Update kubeconfig
   aws eks update-kubeconfig --region eu-west-3 --name voltguard-cluster-dev
   ```

2. **Terraform state lock**
   ```bash
   # Force unlock (use with caution)
   terraform force-unlock LOCK_ID
   ```

3. **Insufficient permissions**
   - Ensure your AWS IAM user/role has required permissions
   - Check CloudTrail for denied actions

## Related Documentation

- [Kubernetes Manifests](../k8s/README.md)
- [Architecture Overview](../../docs/architecture-overview.md)
- [Security Policies](../../security/policies/)

## License

This infrastructure code is part of the VoltGuard project.

# ==========================================================
# VOLTGUARD INFRASTRUCTURE - MAIN CONFIGURATION
# Provisionnement d'un cluster EKS sécurisé pour microservices IoT
# ==========================================================
#
# Architecture:
# - VPC isolé avec subnets publics/privés sur 3 AZs
# - Cluster EKS pour l'orchestration des microservices
# - RDS PostgreSQL pour la persistance
# - ElastiCache Redis pour le cache et Pub/Sub
# - Secrets Manager pour la gestion sécurisée des credentials
#
# Analogie électrique:
# - VPC = Tableau général de distribution (TGBT)
# - Subnets = Circuits dédiés (éclairage, prises, etc.)
# - Security Groups = Disjoncteurs différentiels
# - NAT Gateway = Transformateur d'isolation
# ==========================================================

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.23"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.11"
    }
  }

  # Backend S3 pour le state partagé (décommenter en production)
  # backend "s3" {
  #   bucket         = "voltguard-terraform-state"
  #   key            = "infrastructure/terraform.tfstate"
  #   region         = "eu-west-3"
  #   encrypt        = true
  #   dynamodb_table = "voltguard-terraform-locks"
  # }
}

# ==========================================================
# PROVIDER CONFIGURATION
# ==========================================================

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "VoltGuard"
      Environment = var.environment
      ManagedBy   = "Terraform"
      Owner       = "DevOps"
    }
  }
}

# Configure Kubernetes provider after EKS cluster is created
provider "kubernetes" {
  host                   = module.eks.cluster_endpoint
  cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)

  exec {
    api_version = "client.authentication.k8s.io/v1beta1"
    command     = "aws"
    args        = ["eks", "get-token", "--cluster-name", module.eks.cluster_name]
  }
}

provider "helm" {
  kubernetes {
    host                   = module.eks.cluster_endpoint
    cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)

    exec {
      api_version = "client.authentication.k8s.io/v1beta1"
      command     = "aws"
      args        = ["eks", "get-token", "--cluster-name", module.eks.cluster_name]
    }
  }
}

# ==========================================================
# DATA SOURCES
# ==========================================================

data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

# ==========================================================
# 1. NETWORKING - VPC & SUBNETS
# Isolation réseau comme un TGBT (Tableau Général Basse Tension)
# ==========================================================

module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "5.1.0"

  name = "${var.project_name}-vpc-${var.environment}"
  cidr = var.vpc_cidr

  # Haute disponibilité sur 3 zones (comme 3 phases électriques)
  azs = slice(data.aws_availability_zones.available.names, 0, 3)

  # Subnets privés: Microservices, Bases de données (isolés du public)
  private_subnets = [
    cidrsubnet(var.vpc_cidr, 4, 0),  # 10.0.0.0/20 - AZ-a
    cidrsubnet(var.vpc_cidr, 4, 1),  # 10.0.16.0/20 - AZ-b
    cidrsubnet(var.vpc_cidr, 4, 2)   # 10.0.32.0/20 - AZ-c
  ]

  # Subnets publics: Load Balancers, NAT Gateways
  public_subnets = [
    cidrsubnet(var.vpc_cidr, 4, 4),  # 10.0.64.0/20 - AZ-a
    cidrsubnet(var.vpc_cidr, 4, 5),  # 10.0.80.0/20 - AZ-b
    cidrsubnet(var.vpc_cidr, 4, 6)   # 10.0.96.0/20 - AZ-c
  ]

  # Subnets dédiés aux bases de données (isolation maximale)
  database_subnets = [
    cidrsubnet(var.vpc_cidr, 4, 8),  # 10.0.128.0/20 - AZ-a
    cidrsubnet(var.vpc_cidr, 4, 9),  # 10.0.144.0/20 - AZ-b
    cidrsubnet(var.vpc_cidr, 4, 10)  # 10.0.160.0/20 - AZ-c
  ]

  # NAT Gateway pour accès internet sortant depuis subnets privés
  enable_nat_gateway     = true
  single_nat_gateway     = var.environment == "dev" # Économie en dev, HA en prod
  one_nat_gateway_per_az = var.environment == "prod"

  # DNS support pour service discovery
  enable_dns_hostnames = true
  enable_dns_support   = true

  # Database subnet group pour RDS
  create_database_subnet_group       = true
  create_database_subnet_route_table = true

  # Tags requis pour EKS auto-discovery
  public_subnet_tags = {
    "kubernetes.io/role/elb"                    = 1
    "kubernetes.io/cluster/${var.project_name}" = "shared"
  }

  private_subnet_tags = {
    "kubernetes.io/role/internal-elb"           = 1
    "kubernetes.io/cluster/${var.project_name}" = "shared"
  }

  tags = {
    Component = "Networking"
  }
}

# ==========================================================
# 2. EKS CLUSTER - Kubernetes Orchestration
# Le "cerveau" qui orchestre tous les microservices
# ==========================================================

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "19.21.0"

  cluster_name    = "${var.project_name}-cluster-${var.environment}"
  cluster_version = var.kubernetes_version

  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnets

  # Endpoint access configuration
  cluster_endpoint_public_access  = true
  cluster_endpoint_private_access = true

  # Restrict public access to specific IPs (sécurité)
  cluster_endpoint_public_access_cidrs = var.allowed_cidr_blocks

  # Enable IRSA (IAM Roles for Service Accounts)
  enable_irsa = true

  # Cluster addons
  cluster_addons = {
    coredns = {
      most_recent = true
    }
    kube-proxy = {
      most_recent = true
    }
    vpc-cni = {
      most_recent              = true
      before_compute           = true
      service_account_role_arn = module.vpc_cni_irsa.iam_role_arn
      configuration_values = jsonencode({
        env = {
          ENABLE_PREFIX_DELEGATION = "true"
          WARM_PREFIX_TARGET       = "1"
        }
      })
    }
    aws-ebs-csi-driver = {
      most_recent              = true
      service_account_role_arn = module.ebs_csi_irsa.iam_role_arn
    }
  }

  # Managed Node Groups
  eks_managed_node_groups = {
    # Node group principal pour les microservices
    voltguard_services = {
      name           = "voltguard-services"
      instance_types = var.node_instance_types

      min_size     = var.node_min_size
      max_size     = var.node_max_size
      desired_size = var.node_desired_size

      capacity_type = var.environment == "prod" ? "ON_DEMAND" : "SPOT"

      # Labels Kubernetes pour le scheduling
      labels = {
        role        = "services"
        environment = var.environment
      }

      # Taints pour isoler les workloads (optionnel)
      # taints = [{
      #   key    = "dedicated"
      #   value  = "services"
      #   effect = "NO_SCHEDULE"
      # }]

      # Update configuration
      update_config = {
        max_unavailable_percentage = 33
      }

      tags = {
        Component = "Compute"
      }
    }

    # Node group dédié aux analytics (workloads CPU-intensive)
    voltguard_analytics = {
      name           = "voltguard-analytics"
      instance_types = ["t3.large", "t3.xlarge"]

      min_size     = 1
      max_size     = 3
      desired_size = 1

      capacity_type = "SPOT" # Économie pour les workloads tolerant aux interruptions

      labels = {
        role        = "analytics"
        environment = var.environment
      }

      taints = [{
        key    = "dedicated"
        value  = "analytics"
        effect = "NO_SCHEDULE"
      }]

      tags = {
        Component = "Analytics"
      }
    }
  }

  # Cluster security group rules
  cluster_security_group_additional_rules = {
    ingress_nodes_ephemeral_ports_tcp = {
      description                = "Nodes on ephemeral ports"
      protocol                   = "tcp"
      from_port                  = 1025
      to_port                    = 65535
      type                       = "ingress"
      source_node_security_group = true
    }
  }

  # Node security group rules
  node_security_group_additional_rules = {
    ingress_self_all = {
      description = "Node to node all ports/protocols"
      protocol    = "-1"
      from_port   = 0
      to_port     = 0
      type        = "ingress"
      self        = true
    }
  }

  # aws-auth configmap
  manage_aws_auth_configmap = true

  aws_auth_roles = var.aws_auth_roles

  tags = {
    Component = "Orchestration"
  }
}

# IRSA for VPC CNI
module "vpc_cni_irsa" {
  source  = "terraform-aws-modules/iam/aws//modules/iam-role-for-service-accounts-eks"
  version = "5.30.0"

  role_name             = "${var.project_name}-vpc-cni-${var.environment}"
  attach_vpc_cni_policy = true
  vpc_cni_enable_ipv4   = true

  oidc_providers = {
    main = {
      provider_arn               = module.eks.oidc_provider_arn
      namespace_service_accounts = ["kube-system:aws-node"]
    }
  }
}

# IRSA for EBS CSI Driver
module "ebs_csi_irsa" {
  source  = "terraform-aws-modules/iam/aws//modules/iam-role-for-service-accounts-eks"
  version = "5.30.0"

  role_name             = "${var.project_name}-ebs-csi-${var.environment}"
  attach_ebs_csi_policy = true

  oidc_providers = {
    main = {
      provider_arn               = module.eks.oidc_provider_arn
      namespace_service_accounts = ["kube-system:ebs-csi-controller-sa"]
    }
  }
}

# ==========================================================
# 3. RDS POSTGRESQL - Primary Database
# Stockage persistant pour users, orgs, sites, configurations
# ==========================================================

module "rds_postgresql" {
  source  = "terraform-aws-modules/rds/aws"
  version = "6.3.0"

  identifier = "${var.project_name}-postgresql-${var.environment}"

  engine               = "postgres"
  engine_version       = "15.4"
  family               = "postgres15"
  major_engine_version = "15"
  instance_class       = var.db_instance_class

  allocated_storage     = var.db_allocated_storage
  max_allocated_storage = var.db_max_allocated_storage

  db_name  = "voltguard"
  username = "voltguard_admin"
  port     = 5432

  # Gestion sécurisée du mot de passe via Secrets Manager
  manage_master_user_password = true

  # Multi-AZ pour la haute disponibilité (prod uniquement)
  multi_az = var.environment == "prod"

  # Networking
  db_subnet_group_name   = module.vpc.database_subnet_group_name
  vpc_security_group_ids = [module.rds_security_group.security_group_id]

  # Maintenance & Backup
  maintenance_window      = "Mon:00:00-Mon:03:00"
  backup_window           = "03:00-06:00"
  backup_retention_period = var.environment == "prod" ? 30 : 7

  # Performance Insights
  performance_insights_enabled          = true
  performance_insights_retention_period = 7

  # Encryption
  storage_encrypted = true

  # Deletion protection (prod)
  deletion_protection = var.environment == "prod"
  skip_final_snapshot = var.environment != "prod"

  # Parameter group customization
  parameters = [
    {
      name  = "log_connections"
      value = "1"
    },
    {
      name  = "log_disconnections"
      value = "1"
    },
    {
      name  = "log_statement"
      value = "ddl"
    }
  ]

  tags = {
    Component = "Database"
  }
}

# Security Group for RDS
module "rds_security_group" {
  source  = "terraform-aws-modules/security-group/aws"
  version = "5.1.0"

  name        = "${var.project_name}-rds-sg-${var.environment}"
  description = "Security group for RDS PostgreSQL - Only EKS access"
  vpc_id      = module.vpc.vpc_id

  # Ingress from EKS nodes only
  ingress_with_source_security_group_id = [
    {
      from_port                = 5432
      to_port                  = 5432
      protocol                 = "tcp"
      description              = "PostgreSQL access from EKS"
      source_security_group_id = module.eks.node_security_group_id
    }
  ]

  tags = {
    Component = "Database"
  }
}

# ==========================================================
# 4. ELASTICACHE REDIS - Cache & Pub/Sub
# Cache pour sessions, rate limiting, et événements temps réel
# ==========================================================

module "elasticache_redis" {
  source  = "terraform-aws-modules/elasticache/aws"
  version = "1.0.0"

  cluster_id = "${var.project_name}-redis-${var.environment}"

  engine         = "redis"
  engine_version = "7.0"
  node_type      = var.redis_node_type

  # Cluster mode disabled for simplicity
  num_cache_nodes = var.environment == "prod" ? 2 : 1

  # Networking
  subnet_ids         = module.vpc.private_subnets
  security_group_ids = [module.redis_security_group.security_group_id]

  # Maintenance
  maintenance_window = "sun:05:00-sun:09:00"
  snapshot_window    = "00:00-05:00"

  # Encryption
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true

  # Auth token managed via Secrets Manager
  auth_token = random_password.redis_auth_token.result

  tags = {
    Component = "Cache"
  }
}

# Security Group for Redis
module "redis_security_group" {
  source  = "terraform-aws-modules/security-group/aws"
  version = "5.1.0"

  name        = "${var.project_name}-redis-sg-${var.environment}"
  description = "Security group for ElastiCache Redis - Only EKS access"
  vpc_id      = module.vpc.vpc_id

  ingress_with_source_security_group_id = [
    {
      from_port                = 6379
      to_port                  = 6379
      protocol                 = "tcp"
      description              = "Redis access from EKS"
      source_security_group_id = module.eks.node_security_group_id
    }
  ]

  tags = {
    Component = "Cache"
  }
}

# Generate Redis auth token
resource "random_password" "redis_auth_token" {
  length  = 32
  special = false # Redis auth tokens don't support all special chars
}

# ==========================================================
# 5. SECRETS MANAGER - Secure Credentials Storage
# Coffre-fort pour tous les secrets de l'application
# ==========================================================

resource "aws_secretsmanager_secret" "app_secrets" {
  name        = "${var.project_name}/app-secrets/${var.environment}"
  description = "Application secrets for VoltGuard microservices"

  tags = {
    Component = "Security"
  }
}

resource "aws_secretsmanager_secret_version" "app_secrets" {
  secret_id = aws_secretsmanager_secret.app_secrets.id
  secret_string = jsonencode({
    jwt_secret           = random_password.jwt_secret.result
    redis_auth_token     = random_password.redis_auth_token.result
    api_gateway_api_key  = random_password.api_gateway_key.result
    analytics_api_key    = random_password.analytics_key.result
  })
}

resource "random_password" "jwt_secret" {
  length  = 64
  special = true
}

resource "random_password" "api_gateway_key" {
  length  = 32
  special = false
}

resource "random_password" "analytics_key" {
  length  = 32
  special = false
}

# ==========================================================
# 6. S3 BUCKET - Report Storage
# Stockage des rapports PDF générés
# ==========================================================

module "s3_reports" {
  source  = "terraform-aws-modules/s3-bucket/aws"
  version = "3.15.0"

  bucket = "${var.project_name}-reports-${var.environment}-${data.aws_caller_identity.current.account_id}"

  # Block public access
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true

  # Versioning
  versioning = {
    enabled = true
  }

  # Encryption
  server_side_encryption_configuration = {
    rule = {
      apply_server_side_encryption_by_default = {
        sse_algorithm = "AES256"
      }
    }
  }

  # Lifecycle rules
  lifecycle_rule = [
    {
      id      = "archive-old-reports"
      enabled = true

      transition = [
        {
          days          = 90
          storage_class = "STANDARD_IA"
        },
        {
          days          = 365
          storage_class = "GLACIER"
        }
      ]

      expiration = {
        days = 2555 # 7 years for compliance
      }
    }
  ]

  tags = {
    Component = "Storage"
  }
}

# ==========================================================
# 7. CLOUDWATCH - Monitoring & Alerting
# Surveillance comme un système de supervision électrique
# ==========================================================

resource "aws_cloudwatch_log_group" "eks_logs" {
  name              = "/aws/eks/${var.project_name}-cluster-${var.environment}/cluster"
  retention_in_days = var.environment == "prod" ? 90 : 30

  tags = {
    Component = "Monitoring"
  }
}

# Alarm for high CPU on EKS nodes
resource "aws_cloudwatch_metric_alarm" "eks_cpu_high" {
  alarm_name          = "${var.project_name}-eks-cpu-high-${var.environment}"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/EC2"
  period              = 300
  statistic           = "Average"
  threshold           = 80
  alarm_description   = "EKS nodes CPU utilization is too high"

  dimensions = {
    AutoScalingGroupName = module.eks.eks_managed_node_groups["voltguard_services"].node_group_autoscaling_group_names[0]
  }

  alarm_actions = var.alarm_sns_topic_arn != "" ? [var.alarm_sns_topic_arn] : []

  tags = {
    Component = "Monitoring"
  }
}

# Alarm for RDS connections
resource "aws_cloudwatch_metric_alarm" "rds_connections_high" {
  alarm_name          = "${var.project_name}-rds-connections-high-${var.environment}"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "DatabaseConnections"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 100
  alarm_description   = "RDS database connections are too high"

  dimensions = {
    DBInstanceIdentifier = module.rds_postgresql.db_instance_identifier
  }

  alarm_actions = var.alarm_sns_topic_arn != "" ? [var.alarm_sns_topic_arn] : []

  tags = {
    Component = "Monitoring"
  }
}

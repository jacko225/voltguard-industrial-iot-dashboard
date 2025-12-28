# ==========================================================
# VOLTGUARD INFRASTRUCTURE - DEV ENVIRONMENT
# Configuration optimisée pour le développement et les tests
# ==========================================================
#
# Caractéristiques DEV:
# - Coûts minimisés (instances small, single NAT)
# - Pas de haute disponibilité (acceptable pour dev)
# - Deletion protection désactivée
# - Logs rétention courte
# ==========================================================

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Backend S3 pour le state partagé
  # backend "s3" {
  #   bucket         = "voltguard-terraform-state"
  #   key            = "dev/terraform.tfstate"
  #   region         = "eu-west-3"
  #   encrypt        = true
  #   dynamodb_table = "voltguard-terraform-locks"
  # }
}

# Import the root module
module "voltguard" {
  source = "../../"

  # General
  project_name = "voltguard"
  environment  = "dev"
  aws_region   = "eu-west-3"

  # Networking
  vpc_cidr            = "10.0.0.0/16"
  allowed_cidr_blocks = ["0.0.0.0/0"] # Open for dev - restrict in real usage

  # EKS - Minimal for cost savings
  kubernetes_version  = "1.28"
  node_instance_types = ["t3.medium"]
  node_min_size       = 1
  node_max_size       = 3
  node_desired_size   = 1

  # RDS - Smallest instance
  db_instance_class        = "db.t3.micro"
  db_allocated_storage     = 20
  db_max_allocated_storage = 50

  # Redis - Smallest instance
  redis_node_type = "cache.t3.micro"

  # Monitoring - No alerts in dev
  alarm_sns_topic_arn = ""

  # Tags
  additional_tags = {
    Environment = "Development"
    CostCenter  = "Development"
    AutoShutdown = "true"
  }
}

# ==========================================================
# DEV-SPECIFIC OUTPUTS
# ==========================================================

output "dev_summary" {
  description = "Development environment summary"
  value       = module.voltguard.infrastructure_summary
}

output "kubectl_command" {
  description = "Command to configure kubectl"
  value       = module.voltguard.eks_configure_kubectl
}

output "database_endpoint" {
  description = "PostgreSQL endpoint"
  value       = module.voltguard.rds_endpoint
}

output "redis_endpoint" {
  description = "Redis endpoint"
  value       = module.voltguard.redis_endpoint
}

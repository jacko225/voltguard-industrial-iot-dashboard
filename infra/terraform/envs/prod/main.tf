# ==========================================================
# VOLTGUARD INFRASTRUCTURE - PRODUCTION ENVIRONMENT
# Configuration haute disponibilité et sécurité maximale
# ==========================================================
#
# Caractéristiques PROD:
# - Haute disponibilité (Multi-AZ, multiple NAT Gateways)
# - Instances plus puissantes
# - Deletion protection activée
# - Backups long terme
# - Monitoring et alertes actifs
# - Accès API restreint par IP
# ==========================================================

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Backend S3 pour le state partagé (OBLIGATOIRE en production)
  backend "s3" {
    bucket         = "voltguard-terraform-state"
    key            = "prod/terraform.tfstate"
    region         = "eu-west-3"
    encrypt        = true
    dynamodb_table = "voltguard-terraform-locks"
  }
}

# Import the root module
module "voltguard" {
  source = "../../"

  # General
  project_name = "voltguard"
  environment  = "prod"
  aws_region   = "eu-west-3"

  # Networking - Restrict access in production
  vpc_cidr = "10.0.0.0/16"
  allowed_cidr_blocks = [
    "OFFICE_IP/32",      # Replace with actual office IP
    "VPN_CIDR/24",       # Replace with VPN CIDR
    "CICD_RUNNER_IP/32"  # Replace with CI/CD runner IP
  ]

  # EKS - Production-grade sizing
  kubernetes_version  = "1.28"
  node_instance_types = ["t3.large", "t3.xlarge", "m5.large"]
  node_min_size       = 3   # Minimum for HA
  node_max_size       = 10  # Scale for peak load
  node_desired_size   = 3

  # IAM roles for cluster access
  aws_auth_roles = [
    {
      rolearn  = "arn:aws:iam::ACCOUNT_ID:role/VoltGuardAdminRole"
      username = "admin"
      groups   = ["system:masters"]
    },
    {
      rolearn  = "arn:aws:iam::ACCOUNT_ID:role/VoltGuardDevOpsRole"
      username = "devops"
      groups   = ["system:masters"]
    },
    {
      rolearn  = "arn:aws:iam::ACCOUNT_ID:role/VoltGuardDeveloperRole"
      username = "developer"
      groups   = ["system:developers"]
    }
  ]

  # RDS - Production instance with headroom
  db_instance_class        = "db.t3.medium"  # Upgrade to db.r5.large for heavy load
  db_allocated_storage     = 100
  db_max_allocated_storage = 500

  # Redis - Production with replication
  redis_node_type = "cache.t3.medium"  # Upgrade to cache.r5.large for heavy load

  # Monitoring - Active alerts
  alarm_sns_topic_arn = "arn:aws:sns:eu-west-3:ACCOUNT_ID:voltguard-prod-alerts"

  # Tags
  additional_tags = {
    Environment    = "Production"
    CostCenter     = "Production"
    Compliance     = "GDPR"
    DataSensitivity = "High"
    BackupPolicy   = "Daily"
  }
}

# ==========================================================
# PRODUCTION-SPECIFIC RESOURCES
# ==========================================================

# Additional WAF for production
resource "aws_wafv2_web_acl" "voltguard_waf" {
  name        = "voltguard-prod-waf"
  description = "WAF for VoltGuard production environment"
  scope       = "REGIONAL"

  default_action {
    allow {}
  }

  # Rate limiting rule
  rule {
    name     = "RateLimitRule"
    priority = 1

    override_action {
      none {}
    }

    statement {
      rate_based_statement {
        limit              = 2000
        aggregate_key_type = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "VoltGuardRateLimit"
      sampled_requests_enabled   = true
    }
  }

  # AWS Managed Rules - Common Rule Set
  rule {
    name     = "AWSManagedRulesCommonRuleSet"
    priority = 2

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "VoltGuardCommonRules"
      sampled_requests_enabled   = true
    }
  }

  # AWS Managed Rules - SQL Injection
  rule {
    name     = "AWSManagedRulesSQLiRuleSet"
    priority = 3

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesSQLiRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "VoltGuardSQLiRules"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "VoltGuardWAF"
    sampled_requests_enabled   = true
  }

  tags = {
    Environment = "Production"
    Component   = "Security"
  }
}

# Enhanced monitoring dashboard
resource "aws_cloudwatch_dashboard" "voltguard_dashboard" {
  dashboard_name = "VoltGuard-Production"

  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6

        properties = {
          title  = "EKS Cluster - CPU Utilization"
          region = "eu-west-3"
          metrics = [
            ["AWS/EC2", "CPUUtilization", "AutoScalingGroupName", module.voltguard.eks_cluster_name]
          ]
          period = 300
          stat   = "Average"
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 0
        width  = 12
        height = 6

        properties = {
          title  = "RDS - Database Connections"
          region = "eu-west-3"
          metrics = [
            ["AWS/RDS", "DatabaseConnections", "DBInstanceIdentifier", "${module.voltguard.project_name}-postgresql-prod"]
          ]
          period = 300
          stat   = "Average"
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6

        properties = {
          title  = "Redis - Cache Hit Rate"
          region = "eu-west-3"
          metrics = [
            ["AWS/ElastiCache", "CacheHitRate", "CacheClusterId", "${module.voltguard.project_name}-redis-prod"]
          ]
          period = 300
          stat   = "Average"
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 6
        width  = 12
        height = 6

        properties = {
          title  = "WAF - Blocked Requests"
          region = "eu-west-3"
          metrics = [
            ["AWS/WAFV2", "BlockedRequests", "WebACL", "voltguard-prod-waf", "Rule", "ALL"]
          ]
          period = 300
          stat   = "Sum"
        }
      }
    ]
  })
}

# ==========================================================
# PRODUCTION OUTPUTS
# ==========================================================

output "prod_summary" {
  description = "Production environment summary"
  value       = module.voltguard.infrastructure_summary
}

output "kubectl_command" {
  description = "Command to configure kubectl"
  value       = module.voltguard.eks_configure_kubectl
}

output "waf_arn" {
  description = "WAF Web ACL ARN"
  value       = aws_wafv2_web_acl.voltguard_waf.arn
}

output "dashboard_url" {
  description = "CloudWatch Dashboard URL"
  value       = "https://eu-west-3.console.aws.amazon.com/cloudwatch/home?region=eu-west-3#dashboards:name=${aws_cloudwatch_dashboard.voltguard_dashboard.dashboard_name}"
}

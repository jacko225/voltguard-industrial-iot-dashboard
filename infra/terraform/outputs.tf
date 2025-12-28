# ==========================================================
# VOLTGUARD INFRASTRUCTURE - OUTPUTS
# Valeurs exportées pour utilisation par d'autres modules/scripts
# ==========================================================

# ----------------------------------------------------------
# VPC OUTPUTS
# ----------------------------------------------------------

output "vpc_id" {
  description = "ID of the VPC"
  value       = module.vpc.vpc_id
}

output "vpc_cidr_block" {
  description = "CIDR block of the VPC"
  value       = module.vpc.vpc_cidr_block
}

output "private_subnet_ids" {
  description = "IDs of the private subnets"
  value       = module.vpc.private_subnets
}

output "public_subnet_ids" {
  description = "IDs of the public subnets"
  value       = module.vpc.public_subnets
}

output "database_subnet_ids" {
  description = "IDs of the database subnets"
  value       = module.vpc.database_subnets
}

output "nat_gateway_ids" {
  description = "IDs of the NAT Gateways"
  value       = module.vpc.natgw_ids
}

# ----------------------------------------------------------
# EKS OUTPUTS
# ----------------------------------------------------------

output "eks_cluster_name" {
  description = "Name of the EKS cluster"
  value       = module.eks.cluster_name
}

output "eks_cluster_endpoint" {
  description = "Endpoint for the EKS cluster API server"
  value       = module.eks.cluster_endpoint
}

output "eks_cluster_certificate_authority" {
  description = "Base64 encoded certificate data for the cluster"
  value       = module.eks.cluster_certificate_authority_data
  sensitive   = true
}

output "eks_cluster_oidc_issuer_url" {
  description = "OIDC issuer URL for the cluster"
  value       = module.eks.cluster_oidc_issuer_url
}

output "eks_cluster_oidc_provider_arn" {
  description = "ARN of the OIDC Provider for IRSA"
  value       = module.eks.oidc_provider_arn
}

output "eks_node_security_group_id" {
  description = "Security group ID attached to the EKS nodes"
  value       = module.eks.node_security_group_id
}

output "eks_cluster_security_group_id" {
  description = "Security group ID attached to the EKS cluster"
  value       = module.eks.cluster_security_group_id
}

output "eks_configure_kubectl" {
  description = "Command to configure kubectl for this cluster"
  value       = "aws eks update-kubeconfig --region ${var.aws_region} --name ${module.eks.cluster_name}"
}

# ----------------------------------------------------------
# RDS OUTPUTS
# ----------------------------------------------------------

output "rds_endpoint" {
  description = "Endpoint of the RDS PostgreSQL instance"
  value       = module.rds_postgresql.db_instance_endpoint
}

output "rds_port" {
  description = "Port of the RDS PostgreSQL instance"
  value       = module.rds_postgresql.db_instance_port
}

output "rds_database_name" {
  description = "Name of the database"
  value       = module.rds_postgresql.db_instance_name
}

output "rds_master_user_secret_arn" {
  description = "ARN of the Secrets Manager secret containing the master password"
  value       = module.rds_postgresql.db_instance_master_user_secret_arn
  sensitive   = true
}

output "rds_security_group_id" {
  description = "Security group ID for RDS"
  value       = module.rds_security_group.security_group_id
}

# ----------------------------------------------------------
# ELASTICACHE OUTPUTS
# ----------------------------------------------------------

output "redis_endpoint" {
  description = "Endpoint of the Redis cluster"
  value       = module.elasticache_redis.cluster_address
}

output "redis_port" {
  description = "Port of the Redis cluster"
  value       = 6379
}

output "redis_security_group_id" {
  description = "Security group ID for Redis"
  value       = module.redis_security_group.security_group_id
}

# ----------------------------------------------------------
# SECRETS MANAGER OUTPUTS
# ----------------------------------------------------------

output "app_secrets_arn" {
  description = "ARN of the application secrets in Secrets Manager"
  value       = aws_secretsmanager_secret.app_secrets.arn
  sensitive   = true
}

output "app_secrets_name" {
  description = "Name of the application secrets in Secrets Manager"
  value       = aws_secretsmanager_secret.app_secrets.name
}

# ----------------------------------------------------------
# S3 OUTPUTS
# ----------------------------------------------------------

output "reports_bucket_name" {
  description = "Name of the S3 bucket for reports"
  value       = module.s3_reports.s3_bucket_id
}

output "reports_bucket_arn" {
  description = "ARN of the S3 bucket for reports"
  value       = module.s3_reports.s3_bucket_arn
}

# ----------------------------------------------------------
# MONITORING OUTPUTS
# ----------------------------------------------------------

output "cloudwatch_log_group_name" {
  description = "Name of the CloudWatch log group for EKS"
  value       = aws_cloudwatch_log_group.eks_logs.name
}

# ----------------------------------------------------------
# SUMMARY OUTPUT
# ----------------------------------------------------------

output "infrastructure_summary" {
  description = "Summary of the deployed infrastructure"
  value = <<-EOT

    ╔══════════════════════════════════════════════════════════════════╗
    ║                    VOLTGUARD INFRASTRUCTURE                       ║
    ║                      Deployment Complete                          ║
    ╠══════════════════════════════════════════════════════════════════╣
    ║                                                                   ║
    ║  Environment: ${var.environment}                                  ║
    ║  Region:      ${var.aws_region}                                   ║
    ║                                                                   ║
    ║  EKS Cluster: ${module.eks.cluster_name}                          ║
    ║  K8s Version: ${var.kubernetes_version}                           ║
    ║                                                                   ║
    ║  Configure kubectl:                                               ║
    ║  aws eks update-kubeconfig --region ${var.aws_region}             ║
    ║    --name ${module.eks.cluster_name}                              ║
    ║                                                                   ║
    ║  PostgreSQL: ${module.rds_postgresql.db_instance_endpoint}        ║
    ║  Redis:      ${module.elasticache_redis.cluster_address}:6379     ║
    ║                                                                   ║
    ║  Reports S3: ${module.s3_reports.s3_bucket_id}                    ║
    ║                                                                   ║
    ╚══════════════════════════════════════════════════════════════════╝

  EOT
}

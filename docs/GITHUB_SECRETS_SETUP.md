# Configuration des Secrets GitHub pour VoltGuard

Ce guide explique comment configurer les secrets nécessaires pour que les pipelines CI/CD fonctionnent correctement.

## Accéder aux Settings

1. Aller sur votre repository GitHub
2. Cliquer sur **Settings** (onglet en haut)
3. Dans le menu latéral: **Secrets and variables** → **Actions**

## Secrets Requis

### AWS - Infrastructure & Déploiement

| Secret | Description | Exemple |
|--------|-------------|---------|
| `AWS_ACCOUNT_ID` | ID de votre compte AWS (12 chiffres) | `123456789012` |
| `AWS_ROLE_ARN` | ARN du rôle IAM pour OIDC (dev/staging) | `arn:aws:iam::123456789012:role/github-actions-role` |
| `AWS_ROLE_ARN_PROD` | ARN du rôle IAM pour production | `arn:aws:iam::123456789012:role/github-actions-role-prod` |

### Notifications (Optionnel)

| Secret | Description |
|--------|-------------|
| `SLACK_WEBHOOK_URL` | Webhook Slack pour les notifications |

## Configuration OIDC AWS (Recommandé)

Au lieu d'utiliser des Access Keys statiques, utilisez OIDC pour une meilleure sécurité.

### 1. Créer l'Identity Provider dans AWS IAM

```bash
# Via AWS CLI
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com \
  --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1
```

### 2. Créer le Rôle IAM

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::YOUR_ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        },
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:YOUR_USERNAME/voltguard-industrial-iot-dashboard:*"
        }
      }
    }
  ]
}
```

### 3. Politique IAM requise

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ECRAccess",
      "Effect": "Allow",
      "Action": [
        "ecr:GetAuthorizationToken",
        "ecr:BatchCheckLayerAvailability",
        "ecr:GetDownloadUrlForLayer",
        "ecr:BatchGetImage",
        "ecr:PutImage",
        "ecr:InitiateLayerUpload",
        "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload",
        "ecr:DescribeImages"
      ],
      "Resource": "*"
    },
    {
      "Sid": "EKSAccess",
      "Effect": "Allow",
      "Action": [
        "eks:DescribeCluster",
        "eks:ListClusters"
      ],
      "Resource": "*"
    }
  ]
}
```

## Alternative: Access Keys (Moins sécurisé)

Si vous préférez utiliser des Access Keys:

| Secret | Description |
|--------|-------------|
| `AWS_ACCESS_KEY_ID` | Access Key ID |
| `AWS_SECRET_ACCESS_KEY` | Secret Access Key |

Modifier le workflow pour utiliser:
```yaml
- name: Configure AWS credentials
  uses: aws-actions/configure-aws-credentials@v4
  with:
    aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
    aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
    aws-region: eu-west-3
```

## Environnements GitHub

Pour la production, configurer des environnements avec approbation:

1. **Settings** → **Environments**
2. Créer `production`
3. Activer **Required reviewers**
4. Ajouter les reviewers autorisés

## Vérification

Après configuration, lancer manuellement le workflow:

1. Aller dans **Actions**
2. Sélectionner le workflow
3. Cliquer **Run workflow**

## Checklist

- [ ] `AWS_ACCOUNT_ID` configuré
- [ ] `AWS_ROLE_ARN` configuré
- [ ] OIDC Provider créé dans AWS
- [ ] Rôle IAM créé avec les permissions
- [ ] Environnement `production` configuré avec reviewers
- [ ] (Optionnel) `SLACK_WEBHOOK_URL` pour notifications

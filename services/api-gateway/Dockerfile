# =============================================================================
# VOLTGUARD API GATEWAY - Dockerfile Multi-stage "Cyber-Optimisé"
# =============================================================================
#
# Image Node.js sécurisée pour la Gateway API.
#
# SÉCURITÉ:
# - Multi-stage build (dev dependencies non incluses)
# - Image Alpine minimale
# - Utilisateur non-root (voltuser)
# - Healthcheck intégré
#
# ANALOGIE ÉLECTRICIEN:
# Comme un coffret de distribution IP65 :
# - Protection contre les intrusions (non-root, minimal image)
# - Étanchéité (pas de dev tools en production)
# - Conformité (versions fixées, audit trail)
#
# =============================================================================

# =============================================================================
# ÉTAPE 1 : BUILDER
# =============================================================================
# Compile le TypeScript et installe les dépendances.

FROM node:20-alpine AS builder

# Métadonnées
LABEL stage="builder"

WORKDIR /build

# Copie des fichiers de dépendances
COPY package*.json ./
COPY tsconfig.json ./

# Installation des dépendances (incluant devDependencies pour la compilation)
RUN npm install

# Copie du code source
COPY src ./src

# Compilation TypeScript
RUN npm run build

# Nettoyage des devDependencies
RUN npm prune --production


# =============================================================================
# ÉTAPE 2 : PRODUCTION
# =============================================================================
# Image finale minimale et sécurisée.

FROM node:20-alpine AS production

# Labels pour la traçabilité
LABEL maintainer="VoltGuard Team" \
      version="1.0.0" \
      description="VoltGuard API Gateway - Point d'entrée sécurisé" \
      security.non-root="true" \
      security.read-only="recommended"

# Variables d'environnement
ENV NODE_ENV=production \
    PORT=8080 \
    # Optimisations Node.js
    NODE_OPTIONS="--max-old-space-size=512" \
    # Sécurité
    NPM_CONFIG_AUDIT=true

WORKDIR /app

# -----------------------------------------------------------------------------
# SÉCURITÉ : Création d'un utilisateur non-root
# -----------------------------------------------------------------------------
# Même principe que pour les autres services :
# - UID/GID > 1000
# - Pas de home directory
# - Shell restreint

RUN addgroup --gid 1001 voltgroup && \
    adduser --uid 1001 --ingroup voltgroup --disabled-password --no-create-home voltuser

# -----------------------------------------------------------------------------
# INSTALLATION
# -----------------------------------------------------------------------------

# Copie des dépendances de production depuis le builder
COPY --from=builder --chown=voltuser:voltgroup /build/node_modules ./node_modules

# Copie du code compilé
COPY --from=builder --chown=voltuser:voltgroup /build/dist ./dist

# Copie du package.json (pour les métadonnées)
COPY --chown=voltuser:voltgroup package.json ./

# -----------------------------------------------------------------------------
# FINALISATION
# -----------------------------------------------------------------------------

# Passage à l'utilisateur non-root
USER voltuser

# Exposition du port
EXPOSE 8080

# Health check pour Kubernetes/Docker
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:8080/live', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

# Commande de démarrage
CMD ["node", "dist/index.js"]


# =============================================================================
# NOTES DE SÉCURITÉ
# =============================================================================
#
# 1. SCAN DE VULNÉRABILITÉS:
#    docker scan voltguard/api-gateway:latest
#
# 2. EXÉCUTION READ-ONLY (recommandé):
#    docker run --read-only --tmpfs /tmp voltguard/api-gateway:latest
#
# 3. LIMITES DE RESSOURCES (production):
#    docker run --memory=256m --cpus=0.5 voltguard/api-gateway:latest
#
# 4. VARIABLES D'ENVIRONNEMENT REQUISES:
#    - JWT_SECRET: Secret pour la validation des tokens
#    - AUTH_SERVICE_URL: URL du service d'authentification
#    - ANALYTICS_SERVICE_URL: URL du service analytics
#
# =============================================================================

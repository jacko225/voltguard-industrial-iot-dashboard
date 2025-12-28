# =============================================================================
# VOLTGUARD DASHBOARD - Dockerfile Multi-stage "Cyber-Optimisé"
# =============================================================================
#
# Build multi-stage pour une image de production minimale et sécurisée.
#
# SÉCURITÉ:
# - Image finale basée sur nginx:alpine (~25 Mo)
# - Aucun outil de build (node, npm) en production
# - Utilisateur non-root
# - Headers de sécurité configurés
#
# ANALOGIE ÉLECTRICIEN:
# Comme un coffret de distribution préfabriqué:
# - Stage 1: Atelier (outils de fabrication = Node.js)
# - Stage 2: Installation finale (juste le tableau = fichiers statiques)
#
# =============================================================================

# =============================================================================
# ÉTAPE 1 : BUILD
# =============================================================================

FROM node:20-alpine AS build

WORKDIR /app

# Copie des fichiers de dépendances (cache Docker optimisé)
COPY package*.json ./

# Installation des dépendances
RUN npm ci --silent

# Copie du code source
COPY . .

# Build de production
RUN npm run build

# =============================================================================
# ÉTAPE 2 : PRODUCTION (Nginx)
# =============================================================================

FROM nginx:alpine AS production

# Labels OCI
LABEL org.opencontainers.image.title="VoltGuard Dashboard" \
      org.opencontainers.image.description="Industrial IoT Dashboard - React + TypeScript" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.vendor="VoltGuard"

# Suppression de la config nginx par défaut
RUN rm -rf /usr/share/nginx/html/*

# Copie des fichiers buildés depuis l'étape 1
COPY --from=build /app/build /usr/share/nginx/html

# Configuration Nginx personnalisée
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Création d'un utilisateur non-root
RUN addgroup -g 1001 -S voltguard && \
    adduser -u 1001 -S voltguard -G voltguard && \
    chown -R voltguard:voltguard /usr/share/nginx/html && \
    chown -R voltguard:voltguard /var/cache/nginx && \
    chown -R voltguard:voltguard /var/log/nginx && \
    touch /var/run/nginx.pid && \
    chown -R voltguard:voltguard /var/run/nginx.pid

# Passage en utilisateur non-root
USER voltguard

# Port exposé
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:80/health || exit 1

# Démarrage Nginx
CMD ["nginx", "-g", "daemon off;"]

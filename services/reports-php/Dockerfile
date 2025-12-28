# =============================================================================
# VOLTGUARD REPORTS - Dockerfile Multi-stage "Cyber-Optimisé"
# =============================================================================
#
# Image PHP sécurisée pour le service de génération de rapports.
#
# SÉCURITÉ:
# - Multi-stage build (composer en stage séparé)
# - Image Alpine minimale
# - Utilisateur non-root (voltuser)
# - Extensions PHP minimales
#
# ANALOGIE ÉLECTRICIEN:
# Comme un coffret de distribution IP65 pour bureau d'études :
# - Contient uniquement les outils nécessaires (PDF, Excel)
# - Protégé contre les intrusions (non-root)
# - Conforme aux normes (extensions validées)
#
# =============================================================================

# =============================================================================
# ÉTAPE 1 : COMPOSER (Installation des dépendances)
# =============================================================================

FROM composer:2.6 AS composer

WORKDIR /app

# Copie des fichiers de dépendances
COPY composer.json composer.lock* ./

# Installation des dépendances (sans dev)
RUN composer install \
    --no-dev \
    --no-scripts \
    --no-autoloader \
    --prefer-dist \
    --ignore-platform-reqs

# Copie du code source
COPY . .

# Génération de l'autoloader optimisé
RUN composer dump-autoload --optimize --no-dev


# =============================================================================
# ÉTAPE 2 : PRODUCTION
# =============================================================================

FROM php:8.3-fpm-alpine AS production

# Labels
LABEL maintainer="VoltGuard Team" \
      version="1.0.0" \
      description="VoltGuard Reports - Génération PDF/Excel" \
      security.non-root="true"

# Variables d'environnement
ENV APP_ENV=production \
    APP_DEBUG=false

WORKDIR /app

# -----------------------------------------------------------------------------
# INSTALLATION DES EXTENSIONS PHP
# -----------------------------------------------------------------------------
# Extensions nécessaires pour :
# - pdo_pgsql : PostgreSQL
# - gd : Génération d'images pour PDF
# - zip : PhpSpreadsheet
# - intl : Internationalisation

RUN apk add --no-cache \
        # Dépendances de build
        $PHPIZE_DEPS \
        # PostgreSQL
        postgresql-dev \
        # GD (images)
        freetype-dev \
        libjpeg-turbo-dev \
        libpng-dev \
        # Zip
        libzip-dev \
        # Intl
        icu-dev \
    && docker-php-ext-configure gd \
        --with-freetype \
        --with-jpeg \
    && docker-php-ext-install -j$(nproc) \
        pdo_pgsql \
        gd \
        zip \
        intl \
        opcache \
    # Nettoyage
    && apk del $PHPIZE_DEPS \
    && rm -rf /var/cache/apk/*

# -----------------------------------------------------------------------------
# CONFIGURATION PHP
# -----------------------------------------------------------------------------

# Opcache pour les performances
RUN echo "opcache.enable=1" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.memory_consumption=128" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.interned_strings_buffer=8" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.max_accelerated_files=4000" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.validate_timestamps=0" >> /usr/local/etc/php/conf.d/opcache.ini

# Limites mémoire pour génération de gros rapports
RUN echo "memory_limit=256M" >> /usr/local/etc/php/conf.d/custom.ini \
    && echo "max_execution_time=120" >> /usr/local/etc/php/conf.d/custom.ini \
    && echo "upload_max_filesize=50M" >> /usr/local/etc/php/conf.d/custom.ini \
    && echo "post_max_size=50M" >> /usr/local/etc/php/conf.d/custom.ini

# -----------------------------------------------------------------------------
# SÉCURITÉ : Création d'un utilisateur non-root
# -----------------------------------------------------------------------------

RUN addgroup -g 1001 voltgroup \
    && adduser -u 1001 -G voltgroup -s /bin/sh -D voltuser

# -----------------------------------------------------------------------------
# INSTALLATION DE L'APPLICATION
# -----------------------------------------------------------------------------

# Copie des dépendances depuis le stage composer
COPY --from=composer --chown=voltuser:voltgroup /app/vendor ./vendor

# Copie du code source
COPY --chown=voltuser:voltgroup . .

# Création des répertoires de stockage
RUN mkdir -p storage/reports storage/logs \
    && chown -R voltuser:voltgroup storage \
    && chmod -R 755 storage

# -----------------------------------------------------------------------------
# SERVEUR WEB INTÉGRÉ
# -----------------------------------------------------------------------------
# Utilisation du serveur PHP intégré pour simplicité
# En production, on utiliserait nginx + php-fpm

# Passage à l'utilisateur non-root
USER voltuser

# Exposition du port
EXPOSE 8082

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8082/health || exit 1

# Commande de démarrage
CMD ["php", "-S", "0.0.0.0:8082", "-t", "public"]


# =============================================================================
# NOTES DE SÉCURITÉ
# =============================================================================
#
# 1. SCAN DE VULNÉRABILITÉS:
#    docker scan voltguard/reports:latest
#
# 2. EXÉCUTION READ-ONLY (attention au storage):
#    docker run --read-only --tmpfs /app/storage voltguard/reports:latest
#
# 3. LIMITES DE RESSOURCES:
#    docker run --memory=256m --cpus=0.5 voltguard/reports:latest
#
# 4. PRODUCTION AVEC NGINX:
#    Utiliser une image nginx + php-fpm pour de meilleures performances
#
# =============================================================================

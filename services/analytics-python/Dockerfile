# =============================================================================
# VOLTGUARD ANALYTICS - Dockerfile Multi-stage "Cyber-Optimisé"
# =============================================================================
#
# Image Python sécurisée pour le service d'analyse prédictive.
#
# SÉCURITÉ:
# - Image slim (pas de packages inutiles)
# - Utilisateur non-root (voltuser)
# - Pas de shell interactif en production
# - Dépendances fixées (pas de "latest")
#
# ANALOGIE ÉLECTRICIEN:
# Comme un coffret IP65 pour environnement industriel :
# - Protection contre les intrusions (non-root)
# - Étanchéité (surface d'attaque minimale)
# - Conformité (versions fixées = certifié)
#
# =============================================================================

# =============================================================================
# ÉTAPE 1 : BUILDER
# =============================================================================
# Installe les dépendances dans un environnement dédié.
# Ces outils de build ne seront PAS dans l'image finale.

FROM python:3.11-slim as builder

# Empêche Python de créer des fichiers .pyc et active le mode unbuffered
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /build

# Copie uniquement les requirements pour bénéficier du cache Docker
COPY requirements.txt .

# Création d'un virtual environment et installation des dépendances
RUN python -m venv /opt/venv && \
    /opt/venv/bin/pip install --upgrade pip && \
    /opt/venv/bin/pip install -r requirements.txt


# =============================================================================
# ÉTAPE 2 : PRODUCTION
# =============================================================================
# Image finale minimale et sécurisée.

FROM python:3.11-slim as production

# Labels pour la traçabilité (important en entreprise)
LABEL maintainer="VoltGuard Team" \
      version="1.0.0" \
      description="VoltGuard Analytics - Prédiction et IDS industriel" \
      security.non-root="true" \
      security.read-only="recommended"

# Configuration Python
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    # Utilise le venv du builder
    PATH="/opt/venv/bin:$PATH" \
    # Variables applicatives
    VOLTGUARD_HOST=0.0.0.0 \
    VOLTGUARD_PORT=5000 \
    VOLTGUARD_DEBUG=false \
    VOLTGUARD_LOG_LEVEL=INFO

WORKDIR /app

# -----------------------------------------------------------------------------
# SÉCURITÉ : Création d'un utilisateur non-root
# -----------------------------------------------------------------------------
# Principe du moindre privilège :
# - UID/GID > 1000 (évite les conflits avec utilisateurs système)
# - Pas de home directory (--no-create-home)
# - Pas de mot de passe (--disabled-password)
# - Shell restreint (--shell /usr/sbin/nologin)

RUN groupadd --gid 1001 voltgroup && \
    useradd --uid 1001 --gid voltgroup --no-create-home --shell /usr/sbin/nologin voltuser

# -----------------------------------------------------------------------------
# INSTALLATION
# -----------------------------------------------------------------------------

# Copie le virtual environment depuis le builder
COPY --from=builder /opt/venv /opt/venv

# Copie le code source avec les bonnes permissions
COPY --chown=voltuser:voltgroup ./app /app/app

# -----------------------------------------------------------------------------
# FINALISATION
# -----------------------------------------------------------------------------

# Passage à l'utilisateur non-root
USER voltuser

# Exposition du port (documentation)
EXPOSE 5000

# Health check pour Kubernetes/Docker
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import httpx; httpx.get('http://localhost:5000/health').raise_for_status()" || exit 1

# Commande de démarrage
# Utilise exec pour que uvicorn reçoive les signaux directement
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5000"]


# =============================================================================
# NOTES DE SÉCURITÉ
# =============================================================================
#
# 1. SCAN DE VULNÉRABILITÉS:
#    docker scan voltguard/analytics:latest
#
# 2. EXÉCUTION READ-ONLY (recommandé):
#    docker run --read-only --tmpfs /tmp voltguard/analytics:latest
#
# 3. LIMITES DE RESSOURCES (production):
#    docker run --memory=512m --cpus=0.5 voltguard/analytics:latest
#
# 4. RÉSEAU ISOLÉ:
#    docker network create --internal voltguard-internal
#    docker run --network=voltguard-internal voltguard/analytics:latest
#
# =============================================================================

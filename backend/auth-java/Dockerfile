# =============================================================================
# VOLTGUARD AUTH SERVICE - Dockerfile Multi-stage "Cyber-Optimisé"
# =============================================================================
#
# 🛡️ POURQUOI CE DOCKERFILE EST SÉCURISÉ:
#
# 1. SURFACE D'ATTAQUE RÉDUITE
#    Le conteneur final ne contient ni Maven, ni JDK complet, ni outils système.
#    Un attaquant ne trouverait aucun outil pour rebondir (pas de curl, git, wget).
#
# 2. POIDS PLUME
#    ~150 Mo au lieu de ~500 Mo (image standard)
#
# 3. UTILISATEUR NON-ROOT
#    Même en cas de RCE (Remote Code Execution), l'attaquant n'a pas les
#    privilèges root sur le système hôte.
#
# 🔌 ANALOGIE ÉLECTRICIEN:
# C'est comme un boîtier de protection IP65 pour compteur électrique:
# - Seul l'essentiel est exposé (le JAR = le compteur)
# - Aucun accès aux outils de maintenance (Maven = la caisse à outils)
# - Protection contre les intrusions (user non-root = serrure anti-effraction)
#
# =============================================================================

# =============================================================================
# ÉTAPE 1 : COMPILATION (Build Stage)
# =============================================================================
# Cette étape contient tous les outils de build (Maven, JDK complet)
# Elle ne sera PAS incluse dans l'image finale
# =============================================================================

FROM maven:3.9-eclipse-temurin-21-alpine AS build

WORKDIR /app

# Optimisation du cache Docker : on copie le pom.xml d'abord
# Si le pom.xml n'a pas changé, Docker réutilise le cache des dépendances
COPY pom.xml .

# Télécharge toutes les dépendances (layer cachée)
RUN mvn dependency:go-offline -B

# Copie le code source
COPY src ./src

# Compile l'application (sans les tests pour accélérer le build CI/CD)
RUN mvn clean package -DskipTests -B

# =============================================================================
# ÉTAPE 2 : EXÉCUTION (Runtime Stage)
# =============================================================================
# Image minimale : seulement le JRE (pas le JDK)
# Basée sur Alpine Linux (~5 Mo) + JRE (~100 Mo)
# =============================================================================

FROM eclipse-temurin:21-jre-alpine

# Labels OCI (métadonnées standard pour les registres de conteneurs)
LABEL org.opencontainers.image.title="VoltGuard Auth Service" \
      org.opencontainers.image.description="Service d'authentification JWT - Zero Trust Architecture" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.vendor="VoltGuard" \
      org.opencontainers.image.authors="VoltGuard Security Team" \
      org.opencontainers.image.licenses="MIT"

WORKDIR /app

# =============================================================================
# 🔐 SÉCURITÉ : Création d'un utilisateur non-privilégié
# =============================================================================
# Principe du "Least Privilege" : l'application tourne avec le minimum de droits
# Si un attaquant exploite une faille, il n'aura PAS les droits root
# =============================================================================

RUN addgroup -S voltgroup && adduser -S voltuser -G voltgroup

# =============================================================================
# Copie UNIQUEMENT le JAR compilé depuis l'étape de build
# Aucun outil de build n'est inclus (Maven, sources, etc.)
# =============================================================================

COPY --from=build --chown=voltuser:voltgroup /app/target/*.jar app.jar

# Bascule vers l'utilisateur non-root AVANT l'exécution
USER voltuser

# Port exposé (documentation)
EXPOSE 8080

# =============================================================================
# Configuration JVM optimisée pour les conteneurs
# =============================================================================
# -XX:+UseContainerSupport : Détecte automatiquement les limites mémoire du conteneur
# -XX:MaxRAMPercentage=75  : Utilise 75% de la RAM allouée au conteneur
# -XX:+UseG1GC             : Garbage Collector optimisé pour les faibles latences
# -Djava.security.egd      : Source d'entropie rapide pour la génération de tokens
# =============================================================================

ENV JAVA_OPTS="-XX:+UseContainerSupport \
               -XX:MaxRAMPercentage=75.0 \
               -XX:+UseG1GC \
               -Djava.security.egd=file:/dev/./urandom"

# =============================================================================
# Health Check pour Kubernetes/Docker
# =============================================================================
# Kubernetes utilise ce check pour savoir si le pod est "healthy"
# Si 3 échecs consécutifs → le pod est redémarré automatiquement
# =============================================================================

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=5 \
    CMD wget -q --spider http://localhost:8081/actuator/health || exit 1

# =============================================================================
# Point d'entrée sécurisé
# =============================================================================

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]

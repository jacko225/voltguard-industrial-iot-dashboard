# VoltGuard Auth Service

Service d'authentification et d'autorisation pour la plateforme VoltGuard IoT.

## Technologies

- **Java 21** (LTS)
- **Spring Boot 3.2**
- **Spring Security 6**
- **JWT** (JSON Web Tokens)
- **PostgreSQL** + **JPA/Hibernate**
- **BCrypt** pour le hachage des mots de passe

## Architecture

```
src/main/java/com/voltguard/auth/
├── config/           # Configuration Spring Security
├── controller/       # REST API endpoints
├── dto/              # Data Transfer Objects
├── exception/        # Gestion des erreurs
├── model/            # Entités JPA (User, Role)
├── repository/       # Accès base de données
├── security/         # JWT (génération/validation)
└── service/          # Logique métier
```

## Endpoints API

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| POST | `/api/v1/auth/register` | Inscription | Non |
| POST | `/api/v1/auth/login` | Connexion | Non |
| POST | `/api/v1/auth/refresh` | Rafraîchir token | Non |
| GET | `/api/v1/auth/me` | Utilisateur courant | Oui |

## Sécurité

### Hachage des mots de passe (RGPD)
```java
// BCrypt avec coût 12 (~250ms par hash)
passwordEncoder.encode(plainPassword);
```

### JWT Structure
```
Header.Payload.Signature
  │       │        │
  │       │        └── HMAC-SHA256(header + payload, secret)
  │       └── {"sub": "user@email.com", "roles": ["ROLE_OPERATOR"], "exp": ...}
  └── {"alg": "HS256", "typ": "JWT"}
```

### Rôles (RBAC)
| Rôle | Description | Permissions |
|------|-------------|-------------|
| ROLE_ADMIN | Administrateur | Tout |
| ROLE_MANAGER | Responsable site | Config + Lecture |
| ROLE_OPERATOR | Électricien terrain | Actions + Lecture |
| ROLE_VIEWER | Lecture seule | Lecture |

## Développement local

### Prérequis
- Java 21+
- Maven 3.9+
- PostgreSQL 15+

### Lancer le service
```bash
# Avec Maven
./mvnw spring-boot:run

# Avec Docker
docker build -t voltguard/auth-service .
docker run -p 8081:8081 \
  -e DATABASE_URL=jdbc:postgresql://host.docker.internal:5432/voltguard \
  -e JWT_SECRET=your-secret-key \
  voltguard/auth-service
```

### Tests
```bash
./mvnw test
```

## Variables d'environnement

| Variable | Description | Défaut |
|----------|-------------|--------|
| `DATABASE_URL` | URL PostgreSQL | `jdbc:postgresql://localhost:5432/voltguard` |
| `DATABASE_USERNAME` | User BDD | `voltguard_admin` |
| `DATABASE_PASSWORD` | Password BDD | `changeme` |
| `JWT_SECRET` | Clé secrète JWT (Base64) | - |
| `JWT_EXPIRATION` | Durée access token (ms) | `900000` (15 min) |
| `SERVER_PORT` | Port du service | `8080` |

## Docker Multi-stage Build

### Pourquoi c'est "Cyber-Optimisé" ?

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    MULTI-STAGE BUILD                                     │
│                                                                          │
│  STAGE 1: BUILD (~500 Mo)          STAGE 2: RUNTIME (~150 Mo)           │
│  ┌─────────────────────────┐       ┌─────────────────────────┐          │
│  │ Maven 3.9               │       │ JRE Alpine seulement    │          │
│  │ JDK 21 complet          │  ──►  │ app.jar                 │          │
│  │ Code source             │       │ Utilisateur non-root    │          │
│  │ Dépendances             │       │ Aucun outil système     │          │
│  └─────────────────────────┘       └─────────────────────────┘          │
│         ❌ JETÉ                           ✅ IMAGE FINALE               │
└─────────────────────────────────────────────────────────────────────────┘
```

| Critère | Avantage |
|---------|----------|
| **Surface d'attaque** | Pas de curl, git, wget, Maven → Impossible de rebondir |
| **Taille image** | 150 Mo vs 500 Mo |
| **Privilèges** | User `voltuser` (non-root) |
| **Secrets** | Variables d'environnement (jamais dans l'image) |

### Argumentaire Entretien

> *"J'ai appliqué le principe de **Container Hardening**. En utilisant le multi-stage build, mon image de production ne contient que le strict nécessaire au runtime. J'ai configuré un utilisateur non-root (`voltuser`). Ainsi, même si une faille applicative permettait une RCE (Remote Code Execution), l'attaquant n'aurait pas les privilèges root sur le système hôte. C'est la même rigueur que d'installer un **boîtier de protection IP65** sur un compteur électrique."*

## Documentation API

Swagger UI disponible sur: `http://localhost:8080/swagger-ui.html`

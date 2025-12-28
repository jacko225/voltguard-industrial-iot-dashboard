# VoltGuard Dashboard

Interface de monitoring industriel pour la plateforme VoltGuard IoT.

## Technologies

- **React 18** + **TypeScript**
- **Vite** (build ultra-rapide)
- **Recharts** (graphiques temps réel)
- **Lucide React** (icônes)
- **SCSS** (design system industriel)

## Architecture

```
src/
├── components/
│   ├── auth/           # Login, Register
│   ├── dashboard/      # Dashboard, MetricCard, AlertsList
│   ├── common/         # Button, Input, Modal
│   └── layout/         # Header, Sidebar, Footer
├── context/            # AuthContext (React Context)
├── services/           # API client, Auth service
├── styles/             # SCSS variables, global styles
├── types/              # TypeScript interfaces
└── utils/              # Helpers, formatters
```

## Design System - Palette Industrielle (GTC)

| Couleur | Usage | Analogie Électricien |
|---------|-------|----------------------|
| `#0f172a` | Fond principal | Tableau électrique |
| `#22c55e` | État nominal | LED verte |
| `#facc15` | Avertissement | Voyant orange |
| `#ef4444` | Défaut critique | LED rouge |
| `#3b82f6` | Données/Infos | Afficheur digital |

## Développement

```bash
npm install
npm run dev
```

## Docker

```bash
docker build -t voltguard/dashboard:latest .
docker run -p 3000:80 voltguard/dashboard:latest
```

## Variables d'environnement

```env
VITE_API_URL=http://localhost:8080
```

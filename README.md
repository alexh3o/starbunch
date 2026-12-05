# Starbunch

**Starbunch** est une page d'accueil familiale auto-hébergée, personnalisable et légère, avec gestion multi-utilisateurs, contrôle parental et déploiement Docker tout-en-un.

> **À propos du développement**  
> Ce projet est **entièrement vibe codé** : l'intégralité du code, de l'architecture et de l'interface a été conçue et générée de manière itérative avec l'assistance d'une IA.

---

## Fonctionnalités

- **Multi-utilisateurs & gestion familiale** :
  - Comptes `admin` et `user` avec assistant de premier démarrage pour créer le premier administrateur.
  - Les administrateurs peuvent consulter et modifier le tableau de bord de n'importe quel membre, ou verrouiller un profil (`is_locked`) tout en laissant le choix du thème clair/sombre à l'utilisateur.
- **Contrôle parental & filtrage par âge** :
  - Filtrage côté serveur selon la date de naissance (`birth_date`) et l'âge minimum (`min_age`) sur les catégories, sites, flux RSS et moteurs de recherche.
  - Mode contrôle parental empêchant les comptes non-admin concernés de gérer le catalogue de sites ou les moteurs de recherche.
- **Tableau de bord modulaire par onglets** :
  - Onglets personnalisables par utilisateur (onglet par défaut *Accueil*).
  - **Cartes de catégories** (personnelles ou partagées en famille) avec largeur configurable (1 à 3 colonnes), taille des tuiles (`mini`, `small`, `normal`, `large`, `xlarge`) et mode minimal.
  - **Catalogue de sites** avec favicons mis en cache localement (y compris pour les services sur réseau local/LAN), icônes personnalisées, captures d'écran, langues et descriptions en Markdown.
  - **Boîtes de recherche** associées à des moteurs configurables.
  - **Flux RSS / Atom** intégrés directement sous forme de cartes.
  - **Widgets** : Horloge (numérique ou analogique, fuseau horaire, format de date) et Météo (via Open-Meteo, temps réel ou prévisions sur 3 ou 5 jours).
- **Personnalisation & sauvegarde** :
  - Thème clair et sombre, arrondis personnalisables (cartes, tuiles, contrôles) et arrière-plans.
  - Export et import JSON de la configuration d'un membre (sites, flux RSS, disposition).

---

## Stack technique

- **Backend** : Node.js 22, Express 4, SQLite (`better-sqlite3` en mode WAL), `bcryptjs`, `cookie-parser`
- **Frontend** : Vue 3 (`<script setup>`), Vite 6, Tailwind CSS 3, `lucide-vue-next`
- **Déploiement** : Conteneur Docker unique servant à la fois l'API REST et le frontend statique compilé

---

## Installation

### Option 1 : Docker Compose (recommandé)

Prérequis : [Docker](https://docs.docker.com/get-docker/) et Docker Compose.

1. Cloner le dépôt :
   ```bash
   git clone <url-du-depot>
   cd starbunch
   ```

2. Construire et démarrer le conteneur :
   ```bash
   docker compose up -d --build
   ```

3. Ouvrir Starbunch dans votre navigateur :
   - Par défaut : `http://localhost:3080`
   - Pour utiliser un autre port sur l'hôte :
     ```bash
     PORT=8080 docker compose up -d --build
     ```

Les données persistantes (base SQLite `app.db`, favicons en cache et médias importés) sont stockées dans le volume Docker `starbunch_data` monté sur `/data`.

---

### Option 2 : Développement local

Prérequis : **Node.js 22+** (et les outils de compilation C++ si `better-sqlite3` nécessite une compilation native sur votre système).

#### Lancement rapide sous Windows

Le script PowerShell [`dev.ps1`](dev.ps1) installe automatiquement les dépendances manquantes et démarre le backend et le frontend dans deux fenêtres distinctes :

```powershell
.\dev.ps1
```

#### Lancement manuel (Linux / macOS / Windows)

1. **Démarrer le backend** (port `3000`) :
   ```bash
   cd backend
   npm install
   npm run dev
   ```

2. **Démarrer le frontend** (port `5173`, avec proxy `/api` vers `http://localhost:3000`) :
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

3. Accéder à l'application sur `http://localhost:5173`.

#### Build de production sans Docker

```bash
cd frontend
npm install
npm run build

cd ../backend
npm install --omit=dev
npm start
```

Le serveur Express écoute alors sur `http://localhost:3000` et sert automatiquement les fichiers compilés depuis `frontend/dist`.

---

## Variables d'environnement

| Variable | Défaut | Description |
| --- | --- | --- |
| `PORT` | `3000` (Docker : `3080` sur l'hôte) | Port d'écoute du serveur Node.js (`docker-compose.yml` mappe `${PORT:-3080}:3000`). |
| `DATA_DIR` | `./data` (Docker : `/data`) | Répertoire contenant la base SQLite (`app.db`), `favicons/` et `media/`. |
| `COOKIE_SECURE` | `false` | À passer à `true` uniquement si Starbunch est exposé derrière un reverse proxy HTTPS. Laisser à `false` pour un accès HTTP sur réseau local. |
| `TZ` | `Europe/Paris` (dans `docker-compose.yml`) | Fuseau horaire utilisé par le conteneur. |
| `NODE_ENV` | `production` (dans Docker) | Environnement d'exécution Node.js. |

---

## Premier démarrage

Lors de la toute première visite (base de données vide), Starbunch affiche l'écran de configuration initiale permettant de créer le **premier compte administrateur** ainsi qu'une catégorie partagée par défaut (*Famille*).

---

## Structure du projet

```text
starbunch/
├── backend/            # API REST Express + SQLite (CommonJS)
├── frontend/           # Interface Vue 3 + Vite + Tailwind CSS (ESM)
├── Dockerfile          # Build multi-stage (frontend + runtime Node.js)
├── docker-compose.yml  # Déploiement Docker avec volume persistant
└── dev.ps1             # Script de lancement dev sous Windows
```

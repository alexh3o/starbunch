# AGENTS.md — Starbunch

Guidance for AI coding agents working on **Starbunch**, a self-hosted, customizable family startpage with user management, parental controls, and Docker deployment.

## 1. Project Overview & Stack

Starbunch runs as a **single Docker container** (`Dockerfile`, `docker-compose.yml`) serving both the REST API and the compiled Vue 3 SPA from one Node.js process.

- **Backend (`backend/`)**: Node.js 22, **CommonJS** (`require` / `module.exports`), Express 4, synchronous SQLite via `better-sqlite3` (`WAL` mode, `foreign_keys = ON`), `bcryptjs`, `cookie-parser`. No ORM, no TypeScript, no build step.
- **Frontend (`frontend/`)**: Vue 3 (`<script setup>`), **ESM** (`"type": "module"`), Vite 6 (dev port `5173`, proxying `/api` to `http://localhost:3000`), Tailwind CSS 3 (`darkMode: 'class'`), `lucide-vue-next`. No TypeScript, no Vue Router, no Pinia.
- **Persistence**: Single SQLite database `${DATA_DIR}/app.db` (`./data` in local dev, `/data` in Docker volume `starbunch_data`), plus cached favicons (`favicons/`) and uploaded media (`media/icons/`, `media/screenshots/`).

## 2. Architecture & Key Files

### Backend (`backend/src/`)
- `index.js`: Express entrypoint (`PORT=3000`, `trust proxy = 1`, `express.json({ limit: '15mb' })`, `cookieParser()`), mounts `/api/health`, 11 API routers, secure media/favicon serving (`/api/favicons/:filename`, `/api/media/icons/:filename`, `/api/media/screenshots/:filename`), and SPA static fallback (`./public` in Docker or `../../frontend/dist` locally).
- `db.js`: Opens SQLite, ensures `DATA_DIR` subdirectories exist, runs idempotent table creation & inline migrations, seeds default `language_tags`, and exports serializers (`serializeUser`, `serializeCategory`, `serializeLink`, `serializeSite`, `serializeSearchEngine`) and validators (`parseBirthDate`, `getUserAge`, `isAllowed`, `parseMinAge`, `parseColor`, `parseLanguages`, `parseDescription`, `normalizeUiPreferences`, `ensureDefaultTab`).
- `middleware/auth.js`: Cookie-based sessions (`starbunch_session`, `httpOnly`, `sameSite: 'lax'`, `secure: process.env.COOKIE_SECURE === 'true'`, 30-day TTL in `sessions` table) and authorization helpers (`requireAuth`, `requireAdmin`, `canEditTargetUser`, `canEditCategory`).
- `routes/`: `auth.js`, `users.js`, `tabs.js`, `categories.js`, `links.js`, `sites.js`, `searchEngines.js`, `searchBoxes.js`, `rssCards.js`, `widgets.js`, `languages.js`.
- `services/`:
  - `favicon.js`: SHA-256 domain-hash favicon cache (`<= 512 KB`), detects private/LAN hosts and skips public fallback services (Google S2 / DuckDuckGo) for them.
  - `media.js`: Data-URL image upload, manual PNG/JPEG/GIF/WebP dimension checks (square large icons `128–512 px` `<= 4 MB`, screenshots `<= 8 MB`), 32-hex filenames.
  - `rss.js`: Regex XML parser for RSS 2.0 / Atom (`<= 2 MB`, 10-min in-memory cache, `http`/`https` link sanitization).
  - `weather.js`: Open-Meteo geocoding & forecast client (20-min in-memory cache).
  - `siteImport.js`: Member JSON export/import of sites, RSS feeds, and dashboard layout.

### Frontend (`frontend/src/`)
- `App.vue`: Root shell switching between loading screen, `SetupView` (first-run), `LoginView`, and authenticated workspace (`TopBar`, `TabSidebar`, `SitesAdminView`, `CategoriesAdminView`, `CategoryGrid`, modals, and toast).
- `stores/app.js`: Single reactive `store` (`Vue.reactive`) holding auth/user state, `activeProfileId`, `tabs`/`activeTabId`, cards (`categories`, `searchBoxes`, `rssCards`, `widgets`), `editMode`, `view` (`'home' | 'sites' | 'categories'`), `theme`, `uiPreferences`, computed permissions, API loaders, and `showToast`.
- `api/client.js`: Centralized `fetch` wrapper (`credentials: 'same-origin'`, JSON body/response handling, throws `Error` with `.status` and `.data`).
- `style.css`: Tailwind base/components/utilities, CSS custom properties (`--sb-card-radius`, `--sb-tile-radius`, `--sb-control-radius`), `.sb-card*` / `.sb-tile` / `.sb-control` utility classes, and `.markdown-body`.
- `utils/markdown.js`: Custom XSS-safe Markdown renderer (HTML-escaped first, `http`/`https`/`mailto` links only).
- `utils/languages.js`: Language preset codes and labels.
- `components/`: Vue 3 SFCs for views, cards, widgets, pickers, and modals.

## 3. Architecture & Dependency Policy

- **Stay lightweight**: Do **not** introduce TypeScript, an ORM, Pinia, or Vue Router unless explicitly requested by the user.
- **Minimize npm dependencies**: Prefer native Node.js 22 APIs (e.g. built-in `fetch`, `crypto`, `node:test`) and native browser/Web APIs over adding external packages.
- **Progressive tooling**: Adding lightweight dev tooling (such as automated tests or ESLint/Prettier) is allowed when genuinely useful and aligned with the task, but avoid heavy boilerplate or unsolicited repo-wide rewrites.

## 4. Domain Invariants & Family Management Rules

Every backend endpoint and frontend action **must** preserve these invariants:

- **First-run setup**: `POST /api/auth/setup` is only allowed when `users` is empty. It creates the first `admin` account and a default shared `Famille` category.
- **Roles & admin safety**: Valid roles are `'admin'` and `'user'`. Never allow deleting or demoting the last admin, and never allow an admin to delete their own account.
- **Admin profile management (impersonation)**: Admins can view and edit any member's startpage via `store.activeProfileId` (`?userId=` on GET/DELETE or `user_id` in request bodies). Non-admins must **never** be allowed to read or mutate another user's data.
- **Locked profiles (`is_locked`)**: Non-admin locked users cannot modify their tabs, cards, links, or preferences — **except** switching `theme` (`dark`/`light`) via `PATCH /api/users/me/preferences` when `theme` is the only field (and local sidebar collapse state). Admins can always edit locked profiles.
- **Parental control (`parental_control`)**: Applies only to non-admin users (always forced to `0` for `admin`). Blocks creation/management of catalog sites and search engines and hides the Sites/Categories management views (`canCreateSites`).
- **Age filtering (`birth_date` + `min_age`)**: Enforced **server-side** via `getUserAge` and `isAllowed` across categories, catalog sites, RSS feeds, and search engines/boxes. Profiles without `birth_date` are treated as adults (no age restriction). A site's effective `min_age` falls back to its primary category's `min_age`.
- **Tabs & unified cards model**:
  - Every user always has at least one tab (`user_tabs`), with default tab `'Accueil'` ensured via `ensureDefaultTab(userId)`.
  - Dashboard cards (`category`, `rss`, `search_box`, `widget`) are scoped per `tab_id` and share layout preferences in `user_card_preferences` (`col_span` 1–3, `tile_size` in `'mini' | 'small' | 'normal' | 'large' | 'xlarge'` or `NULL`, `position`, `minimal_mode`).
  - Shared categories (`is_shared = 1`) are pinned to a user's tab via `user_added_categories`. Sites and links support multiple categories via `site_categories` and `link_categories` (with `is_primary`).
- **Input & media security**:
  - Only allow `http:` and `https:` URLs for links, sites, RSS feeds, and search engine templates (templates must contain `%s`).
  - Always validate favicon/media filenames via `isSafeFaviconFilename` / `isSafeMediaFilename` before filesystem access to prevent path traversal.
  - Keep `COOKIE_SECURE` controlled by environment variable (`false` for LAN HTTP, `true` behind HTTPS reverse proxy).

## 5. Database & Migration Rules

- All schema changes go in `backend/src/db.js` and **must be 100% idempotent and backward-compatible** so existing `app.db` volumes upgrade seamlessly on container restart without data loss.
- Use `CREATE TABLE IF NOT EXISTS`, `columnExists(table, column)` before `ALTER TABLE`, and `db.transaction(...)` (with `PRAGMA foreign_keys = OFF` / `ON` only when rebuilding a table) for structural changes.
- Always use parameterized prepared statements (`?` placeholders) — never interpolate user input into SQL.

## 6. Code & UI/UX Conventions

- **Language split**:
  - Code identifiers, file names, and `AGENTS.md`: **English** (`camelCase` in JS, `snake_case` in SQL columns and JSON API payloads).
  - **All user-facing UI text, API error messages, validation messages, toasts, and code comments: French.**
- **Frontend styling & UX**:
  - Always support both **light and dark themes** (`dark:` Tailwind classes on every new element).
  - Use the customizable radius classes `.sb-card`, `.sb-card-header`, `.sb-card-body`, `.sb-tile`, `.sb-control` (backed by `--sb-*-radius` CSS variables) on dashboard cards, tiles, and controls.
  - Use `lucide-vue-next` for icons (consistent with existing views/modals).
  - Follow existing modal patterns (`fixed inset-0 z-50 ... backdrop-blur-sm`, `@click.self="$emit('close')"`) and surface user feedback with `showToast(message, type)`.
  - Route all HTTP requests through `frontend/src/api/client.js`.

## 7. Known Pitfalls & Codebase Quirks

- **CommonJS vs ESM**: `backend/` uses CommonJS (`require`/`module.exports`); `frontend/` uses ESM (`import`/`export`). Do not mix module formats.
- **Synchronous SQLite**: `better-sqlite3` is synchronous; wrap multi-statement writes in `db.transaction(...)` to keep state consistent.
- **Legacy columns on `users`**: `widgets_enabled`, `weather_enabled`, `weather_city`, `clock_enabled`, `search_enabled`, and `search_engine` remain on `users` and in `serializeUser` alongside the newer `user_widgets` and `user_search_boxes` tables. Do not remove them without verifying backward compatibility.
- **Migration ordering in `backend/src/db.js`**: The legacy `ucpSchema` check for `'widget'` on `user_card_preferences` currently runs *after* the `tab_id` migration (and its table-rebuild DDL does not include `tab_id` or `minimal_mode`). When modifying `user_card_preferences`, double-check migration order and preserve all columns (`tab_id`, `col_span`, `tile_size`, `position`, `minimal_mode`).
- **Large JSON payloads**: `express.json({ limit: '15mb' })` is intentional to support base64 data-URL media uploads; keep size validation enforced in `services/media.js`.

## 8. Development Commands & Mandatory Verification

### Local Development
- Full stack (Windows): `.\dev.ps1` (installs missing `node_modules`, starts backend on `:3000` and frontend on `:5173`).
- Backend only: `cd backend && npm run dev` (`node --watch src/index.js`).
- Frontend only: `cd frontend && npm run dev` (`vite`).
- Docker build/run: `docker compose up -d --build` (exposed on `${PORT:-3080}:3000`).

### Mandatory Checks After Modifications
1. **Frontend build**: Run `npm run build` in `frontend/` and verify it completes with zero errors.
2. **Backend syntax & startup**: Verify modified backend files parse cleanly (e.g. `node --check <file>`) and that the server initializes without errors (use a temporary `DATA_DIR` when smoke-testing startup/migrations so local `./data/app.db` is not altered).
3. **Migration safety**: Confirm any DB schema change runs cleanly on both a fresh database and an already-migrated database (idempotency).
4. **RBAC & family safety audit**: Explicitly verify `requireAuth`, `requireAdmin`, `canEditTargetUser`, `canEditCategory`, `is_locked`, `parental_control`, `min_age` / `birth_date`, and `?userId=` / `user_id` access checks on every endpoint and UI flow touched.

## 9. Git, Deployment & Confidentiality Guardrails

- **Never run `git commit`, `git push`, or local deployment scripts (such as git-ignored `deploy.ps1`)** without explicit user approval.
- **Keep private infrastructure details out of tracked files**: Never write server IP addresses, SSH users, remote paths, credentials, or `.env` / `data/` contents into `AGENTS.md` or any versioned file.
- Do not modify or commit anything under `data/` (`app.db`, favicons, uploaded media).

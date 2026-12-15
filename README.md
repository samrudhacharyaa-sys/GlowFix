# GlowFix — Smart Street Light Fault Reporting System

**A Brighter Street Starts With Your Report.**

GlowFix is a full-stack municipal street light fault reporting system. Citizens report
faulty street lights with a location, landmark, description and photos, then track each
complaint from **Pending → In Progress → Resolved**. Administrators get a city-wide
queue, statistics, status updates with notes for citizens, and full repair timelines.

- React 19 + Vite frontend, plain CSS design system (navy + street-light yellow)
- Node.js + Express REST API with JWT auth and role guards (citizen / admin / owner)
- MongoDB via Mongoose when `MONGODB_URI` is set, otherwise an identical local JSON store
- Photo upload (JPG/PNG/WebP, 5 MB each, up to 3 per complaint), verified as
  streetlight-related by a local CLIP vision model before it can be attached
- One Owner, at most 10 invited active Admins, unlimited citizen accounts
- English + Kannada UI, bright Light theme (default) + optional Dark theme, responsive
  sidebar/hamburger layout

## Run it

```sh
bun install
bun run dev      # API on :5050 + Vite on :5173
```

Open http://localhost:5173.

Other scripts:

| Command | What it does |
| --- | --- |
| `bun run dev` | Runs `node server/index.js` (watch) and Vite together |
| `bun run dev:server` | API only, on `PORT` (default 5050) |
| `bun run dev:client` | Vite dev server only (proxies `/api` and `/uploads` to :5050) |
| `bun run build` | Production frontend build into `dist/` |
| `bun start` | Express serves the API **and** `dist/` on `PORT` |
| `bun run seed` | Re-seeds demo citizens and complaints |
| `bun run admin:create` | Creates an administrator directly (prints a generated password) |
| `bun run admin:invite` | Issues a single-use administrator invite code (CLI fallback) |
| `bun run owner:setup` | Creates or resets the single Owner account (backend only) |

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@glowfix.gov.in` | `Admin@12345` |
| Citizen | `citizen@glowfix.gov.in` | `Citizen@123` |
| Citizen | `ravi.kumar@example.com` | `Citizen@123` |
| Citizen | `ananya.rao@example.com` | `Citizen@123` |

The demo admin account is created on first boot (set `SEED_DEMO_ADMIN=false` to skip
it). Demo complaints are seeded when `SEED_DEMO` is not `false` and the store is empty.
Set `SEED_DEMO=false` for a clean production database.

## Owner account (exactly one)

GlowFix has one Owner who manages administrators. The Owner is created **only** from the
backend and there is no public route that can create, list or promote an Owner.

- On boot, `ensureOwner()` looks for an account with `role: "owner"`. The first time it
  runs it creates one:
  - set `OWNER_EMAIL` and `OWNER_PASSWORD` to create it automatically on boot, or
  - open `/admin/setup` in the browser while no Owner exists and enter the Owner's
    name, email and a strong password. The Owner is stored with role `owner` and a
    bcrypt password hash. After the first Owner exists, this page and
    `POST /api/auth/owner/setup` refuse every request permanently.
  - no default Owner account or hardcoded password is created on boot when those
    environment variables are not set. The old CLI random-password file flow was
    replaced by the web setup page.
- Run it deliberately at any time with `bun run owner:setup` (same behaviour, and it can
  reset the Owner password: `bun run owner:setup -- --password "…"`).
- A second Owner can never be created: boot and the CLI both refuse when one exists, user
  creation rejects the role, and public registration is hard-wired to `citizen`.
- Sign in at `/admin/login` (or `/login`) and you land on `/owner`, the Owner console.

### Invitations and the 10-admin limit

The Owner console (`/owner`) is the only way to manage administrators over HTTP:

- generate invitation codes (1–168 h expiry, several at a time),
- see every invite as **pending / used / expired / revoked**, who used it and when,
- revoke a pending code,
- list administrators with status, activate/deactivate them, or remove them.

Rules enforced on the backend, not just in the UI:

- an invite is redeemed only if it exists, has not expired, is not revoked, is unused and
  matches the email it was bound to;
- codes are 32 random bytes (base32, grouped) and only their SHA-256 hash is stored, so
  the plain code exists once in the Owner's browser and nowhere else — it is never in a
  list response, in logs, or in the frontend bundle;
- registration is serialised through one in-process lock and the active-admin count is
  re-checked immediately before insert, so simultaneous signups cannot exceed the cap;
- `MAX_ACTIVE_ADMINS` (default 10) counts only `active` admins — deactivated admins do
  not hold a seat, so a replacement can be invited; a rejected signup does not burn its
  invitation;
- a deactivated account is refused at login **and** on every request, even with a token it
  already holds.

The CLI equivalents (`admin:bootstrap`, `admin:invite`) still work for the very first
administrator or for recovery when nobody can sign in.

## Administrator accounts

Citizen registration (`POST /api/auth/register`) can only ever create `citizen`
accounts. Administrator accounts are created in one of two privileged ways:

### 0. First administrator (bootstrap, no admin exists yet)

When the project has no administrator at all, run this once from the server shell:

```sh
bun run admin:bootstrap              # open code, valid 24 h
bun run admin:bootstrap -- --email you@city.gov.in   # bound to your email
```

The code is printed in the terminal **and** written once to
`server/data/admin-bootstrap.txt` (mode `600`, gitignored), so you can reopen it later.
Open `/admin/register`, fill in your name, email and a strong password, paste the code,
and the account is created with `role: "admin"` and signed in to `/admin`. The plaintext
file is deleted automatically as soon as the code is used.

- The command is CLI-only: there is no HTTP route that creates or lists invites, so a
  citizen can never generate a code.
- It refuses to run when `NODE_ENV=production`; use `admin:create` or an existing
  administrator's invite there.
- Codes are single use, expire (1–168 h), and leave only a SHA-256 hash behind.

### 1. Invite code (preferred, for every admin after the first)

Normally the Owner generates these in the Owner console (`/owner`). From a shell:

```sh
bun run admin:invite -- --email asha.rao@city.gov.in --hours 24
```

The command prints a **single-use** code once. Only its SHA-256 hash is stored in
`server/data/admin-invites.json` (mode `600`). Open `/admin/register`, enter the name,
email and a strong password, paste the code, and the account is created with
`role: "admin"` and signed in straight to `/admin`.

- The code is refused if it is invalid, expired (default 24 h, max 7 days), already
  used, or bound to a different email address.
- Codes are optional to bind: omit `--email` for an open code, or bind it to one
  address so a forwarded code cannot be used by anyone else.
- Registration is rate-limited with the rest of `/api/auth`.

### 2. Direct provisioning / recovery (first admin, or locked out)

```sh
bun run admin:create -- --name "Asha Rao" --email asha.rao@city.gov.in
```

A 20-character random password is generated and printed once. Pass `--password` to
choose your own (it is validated against the 12-character policy). The command
refuses an email that already exists and writes through the normal repository, so it
uses MongoDB when `MONGODB_URI` is set and the local JSON store otherwise.

Passwords are bcrypt hashes (cost 12 for administrator accounts, 10 for citizens).
Administrators can change their password under **Settings → Account security**.

> The seeded demo admin and its documented password are for local demos only. Before
deploying, set `SEED_DEMO_ADMIN=false`, point `MONGODB_URI` at your database, and
create the real administrator with `admin:create`.

## Photo verification (AI)

Every upload is checked on the server before it can be attached to a report. The API runs
the CLIP vision model `Xenova/clip-vit-base-patch32` locally through
`@huggingface/transformers`, comparing the image against streetlight descriptions
("a street light beside a road at night", "a broken or damaged street light lamp head with
wires", "a broken lamp bulb close-up", …) and counter-descriptions (selfie, pet, food,
car, building without a streetlight, document, screenshot).

- **No API key or external service is needed.** Weights (~150 MB) download once into
  `VISION_CACHE_DIR`; the first check after boot takes ~12 s, later ones ~1 s.
- Accept when the best streetlight score is ≥ `ACCEPT_THRESHOLD` (0.12) and higher than
  the best counter-label score. Only the image content is used — filenames, EXIF and
  camera data are ignored, so AI-generated streetlight images pass as well.
- Rejections return a human-readable message and the file is discarded; accepted images
  are only attached when the citizen actually submits the report.
- Failures are explicit: an unsupported type, oversized file or model error returns an
error the uploader shows, and nothing is attached.
- This verifies that the **photo shows a street light**, not that the fault is real. Fault
  authenticity is still the administrator's review job, and the UI says so.

## Configuration

Copy `.env.example` to `.env` and adjust. Nothing is required for local development.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5050` | API port |
| `HOST` | `127.0.0.1` | API bind address |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |
| `JWT_SECRET` | dev fallback | **Set a long random value in production** |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `MONGODB_URI` | *(empty)* | MongoDB connection string; empty = local JSON store |
| `SEED_DEMO` | `true` | Seed demo citizens/complaints on an empty store |
| `SEED_DEMO_ADMIN` | `true` | Create the seeded demo admin on boot; set `false` in production |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Municipal Administrator / admin@glowfix.gov.in / Admin@12345 | Seeded demo admin account |
| `ADMIN_INVITE_FILE` | `server/data/admin-invites.json` | Hashed single-use admin invite registry |
| `OWNER_NAME` / `OWNER_EMAIL` / `OWNER_PASSWORD` | GlowFix Owner / owner@glowfix.gov.in / generated | Owner created once on boot; password falls back to a generated one |
| `OWNER_CREDENTIALS_FILE` | `server/data/owner-credentials.txt` | Where a generated Owner password is written (mode 600) |
| `MAX_ACTIVE_ADMINS` | `10` | Hard cap on active administrators (Owner excluded) |
| `VISION_ENABLED` | `true` | Set `false` to skip photo verification |
| `VISION_MODEL` | `Xenova/clip-vit-base-patch32` | CLIP model used for photo verification |
| `VISION_CACHE_DIR` | `server/models` | Where the model weights are cached (~150 MB, downloaded once) |
| `UPLOAD_DIR` | `server/uploads` | Where uploaded photos are stored |
| `DATA_FILE` | `server/data/glowfix.json` | JSON store file (when Mongo is not used) |

### MongoDB

Set `MONGODB_URI` (for example `mongodb://127.0.0.1:27017/glowfix`) and restart. The API
uses the same repository layer for both stores, so no other change is needed. If Mongo is
unreachable, the server logs a warning and falls back to the JSON store.

## Project structure

```
server/
  app.js, index.js, config.js      Express app, entry point, environment
  services/owner.js                single-Owner bootstrap (+ owner:setup CLI)
  services/invites.js              hashed, single-use admin invitations
  services/admin-accounts.js       invite redemption + 10-admin cap
  services/image-verification.js   CLIP streetlight check for uploaded photos
  db/                              store selection: mongoose or file store
  models/                          User and Complaint schemas
  repositories/                    query/pagination/statistics helpers
  routes/                          auth, profile, complaints, admin, public
  middleware/                      JWT auth, uploads, error handling
  services/bootstrap.js            admin bootstrap + demo seed
  data/, uploads/                  local JSON store and uploaded photos
src/
  pages/                           landing, auth, citizen and admin screens
  components/                      shell, cards, charts, tables, uploader, timeline
  context/                         auth, preferences (theme/language), toasts
  lib/                             API client, formatters
  i18n.js                          English and Kannada dictionaries
  styles.css                       design tokens and all component styles
```

## API

All routes are under `/api`. Send `Authorization: Bearer <token>` for protected routes.

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | public | Service health |
| GET | `/public/stats` | public | Landing-page totals |
| GET | `/public/meta` | public | Fault categories and statuses |
| POST | `/auth/register` | public | Citizen registration |
| POST | `/auth/login` | public | Citizen (or any account) login |
| POST | `/auth/admin/login` | public | Admin-only login (403 for citizens) |
| POST | `/auth/admin/register` | invite code | Create an administrator from a single-use invite |
| POST | `/public/verify-image` | public | AI streetlight check for an upload (`multipart`, field `photo`) |
| GET | `/auth/me` | signed in | Current user |
| GET/PATCH | `/profile` | signed in | Read/update name, phone, address |
| PATCH | `/profile/password` | signed in | Change password |
| PATCH | `/profile/settings` | signed in | Theme, language, notification prefs |
| POST | `/complaints` | citizen | Create complaint (`multipart/form-data`, `photos` files) |
| GET | `/complaints/mine` | citizen | Paginated list (`status`, `q`, `page`, `limit`) |
| GET | `/complaints/stats/mine` | citizen | Totals, trend, categories, recent |
| GET | `/complaints/:id` | owner or admin | Complaint with status history |
| GET | `/admin/stats` | admin or owner | City-wide statistics and recent queue |
| GET | `/admin/complaints` | admin or owner | Paginated queue (`status`, `category`, `q`, `page`, `limit`) |
| GET | `/admin/complaints/:id` | admin or owner | Complaint detail |
| PATCH | `/admin/complaints/:id/status` | admin or owner | Update status + citizen note |
| DELETE | `/admin/complaints/:id` | admin or owner | Delete complaint and its photos |
| GET | `/owner/overview` | owner | Admin capacity, invite and account summary |
| GET | `/owner/invites` | owner | Every invite with status (no codes, no hashes) |
| POST | `/owner/invites` | owner | Create an invite code (returns the plain code once) |
| POST | `/owner/invites/:id/revoke` | owner | Revoke a pending invite |
| GET | `/owner/admins` | owner | Administrators with status |
| PATCH | `/owner/admins/:id` | owner | Activate/deactivate an administrator |
| DELETE | `/owner/admins/:id` | owner | Remove an administrator |

## Deploying

GlowFix needs a Node.js host because the API is Express (not a Cloudflare Worker).
Docker is the recommended path; a plain Node process works too.

### Production deployment (Vercel + Render)

The live site (`https://glowfix-new.vercel.app`) uses two services: Vercel serves the Vite
frontend from `dist/`, and Render runs the Express API from `server/`.

**Vercel project (frontend)**

- **Root Directory:** repo root (empty / `./`). Do not set it to `frontend/`; that folder no longer exists.
- **Framework Preset:** Vite. **Build Command:** `npm run build`. **Output Directory:** `dist`.
  These also come from `vercel.json`.
- **Environment variables** (Production, and Preview if you use previews):

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://glowfix-api.onrender.com` |
| `VITE_PUBLIC_APP_URL` | `https://glowfix-new.vercel.app` |

Redeploy `main` after you change the variables. The frontend build embeds these values,
so you must redeploy when they change. `VITE_API_URL` is the API origin only (no `/api`);
the code ignores `localhost` or IP values in a production build.

**Render service (API)**

Create the service from `render.yaml` (Render Blueprint), or set the fields to match:

| Setting | Value |
| --- | --- |
| Service type / runtime | Web service, Node |
| Build Command | `npm ci && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Disk | `glowfix-persistent`, mount `/var/data`, 2 GB |

Environment variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `TRUST_PROXY_HOPS` | `1` |
| `CLIENT_ORIGIN` | `https://glowfix-new.vercel.app,https://glow-fix.vercel.app,https://glowfix.com,https://www.glowfix.com` |
| `PUBLIC_APP_URL` | `https://glowfix-new.vercel.app` |
| `UPLOAD_DIR` | `/var/data/uploads` |
| `VISION_ENABLED` | `true` |
| `VISION_CACHE_DIR` | `/var/data/models` |
| `SEED_DEMO` | `false` |
| `SEED_DEMO_ADMIN` | `false` |
| `MAX_ACTIVE_ADMINS` | `10` |
| `JWT_SECRET` | long random value (secret) |
| `MONGODB_URI` | your MongoDB connection string (secret) |
| `OWNER_EMAIL` | your Owner login (secret) |
| `OWNER_PASSWORD` | your Owner password (secret) |

Check the update: `GET https://glowfix-api.onrender.com/api/health` must return
`"service":"glowfix-api"`, and `GET https://glowfix-api.onrender.com/api/public/stats` must
return total counts. The old service returns `"status":"online"` and a 404 on
`/api/public/stats`; if you still see that, Render is running the old backend.

Generated QR codes use `PUBLIC_APP_URL` on the server and `VITE_PUBLIC_APP_URL` on the
frontend. Set both to `https://glowfix-new.vercel.app` so new QR codes open the live site.

Render must run the current `server/` code. If `POST /api/auth/admin/login` or
`GET /api/public/stats` returns 404, Render still serves the old backend. In that case,
confirm the Render service is linked to this repo's `main` branch and click **Manual
Deploy** (or push a new commit). After the deploy, check these routes:

- `GET https://glowfix-api.onrender.com/api/health` → `{"status":"ok","service":"glowfix-api"}`
- `GET https://glowfix-api.onrender.com/api/auth/owner/setup-status` → `{"setupRequired":true}` or `false`

Then open these pages on the live site:

- First-time Owner setup: `https://glowfix-new.vercel.app/admin/setup`
- Admin login: `https://glowfix-new.vercel.app/admin/login`
- Admin registration (invite code): `https://glowfix-new.vercel.app/admin/register`

To create the Owner: deploy the current code, open `/admin/setup`, enter your name, email
and a strong password (12+ characters with upper/lower case, a number and a symbol). You
are signed in and sent to `/owner`. From `/owner` (also linked from Control room settings
as **Open Owner console**) generate a one-time invite code, then give it to each new
administrator to register at `/admin/register`. The Owner holds one of the 10 seats, so at
most 9 further active administrators can be added.

### Docker (recommended)

The repo ships `Dockerfile`, `docker-compose.yml` and `.env.production.example`.

`Dockerfile` is a three-stage build:

1. **build** — installs every dependency and runs `vite build`, producing `dist/`.
2. **deps** — installs production dependencies only (`npm ci --omit=dev`), so devDeps
   never reach the runtime image.
3. **runtime** — `node:22-bookworm-slim` with `libgomp1` (required by
   `onnxruntime-node` for the CLIP photo check) and `ca-certificates` (for the model
   download), the production `node_modules`, `server/` and `dist/`, running as the
   non-root `node` user. `HOST` is preset to `0.0.0.0` because the app defaults to
   `127.0.0.1`, which is unreachable from outside a container.

```sh
cp .env.production.example .env.production   # then fill in the real values
docker compose up -d --build
docker compose logs -f
```

`docker compose up` builds the image, reads `.env.production`, publishes port 5050 and
restarts the container unless you stop it. The healthcheck, defined once in the
Dockerfile, polls `/api/health` every 30 s, so `docker compose ps` reports `healthy`
once the API answers. Behind a reverse proxy, change the published port in
`docker-compose.yml` to `"127.0.0.1:5050:5050"` so the app is only reachable through it.

Three named volumes hold everything the image does not. Keep all of them across
redeploys:

| Volume | Mounted at | Holds |
| --- | --- | --- |
| `glowfix-data` | `/app/server/data` | JSON store, admin invite registry, generated owner password |
| `glowfix-uploads` | `/app/server/uploads` | Citizen photos |
| `glowfix-models` | `/app/server/models` | CLIP weights (~150 MB, downloaded on first boot) |

With `MONGODB_URI` set, only uploads and models need to persist. If you swap a named
volume for a bind mount, the host directory must be writable by uid 1000 (`USER node`).

Set these before it goes live — `.env.production.example` documents each one:

| Variable | Production value | Why |
| --- | --- | --- |
| `JWT_SECRET` | long random string, e.g. `openssl rand -hex 32` | Without it the API uses a public development secret and tokens can be forged |
| `CLIENT_ORIGIN` | your public origin, e.g. `https://glowfix.example.gov.in` | CORS allowlist; set it to the origin you actually serve from |
| `SEED_DEMO` | `false` | Stops demo complaints being seeded |
| `SEED_DEMO_ADMIN` | `false` | Otherwise `admin@glowfix.gov.in` / `Admin@12345` exists in production |
| `MONGODB_URI` | your cluster URI | Strongly recommended; empty means the JSON store on `glowfix-data` |
| `OWNER_EMAIL` / `OWNER_PASSWORD` | your owner login | Otherwise a random password is written to `server/data/owner-credentials.txt` in the data volume |
| `PORT` | `5050` | Only override when the host assigns a port |

`NODE_ENV` and `HOST` are set by the image, and the data, upload and model paths are
derived from the app's own location (`/app/server/...`), so none of them belong in
`.env.production`. Create the first real administrator inside the running
container (the CLI scripts ship in `server/scripts`):

```sh
docker exec glowfix npm run admin:create -- --name "Asha Rao" --email asha.rao@city.gov.in
```

### Plain Node process

1. `bun install && bun run build`
2. Set `JWT_SECRET`, `MONGODB_URI`, `CLIENT_ORIGIN` (your public origin),
   `OWNER_EMAIL` + `OWNER_PASSWORD` (or keep `server/data/owner-credentials.txt`) and
   `SEED_DEMO=false` in the environment.
3. Start with `bun start` (or `npm start`). Express serves the built `dist/` SPA and the
   `/api` routes on the same port, so no separate static host is needed.
4. Put a reverse proxy/HTTPS terminator in front of it and make sure `server/uploads`
   (or `UPLOAD_DIR`) is on persistent storage.

Uploaded photos are served from `/uploads`; the Vite dev server proxies that path to the API.

## Installing as an app (PWA)

The built site is installable: `public/manifest.webmanifest`, `public/sw.js` and the
`/icons/*` PNGs are copied into `dist/` at build time, and `index.html` links the manifest
and the Apple touch icon. The service worker is registered in production builds only
(`src/main.jsx`), so `bun run dev` never caches anything.

- Online-first: `/api` and `/uploads` requests are always sent to the network, so a report
  is only shown as submitted after the backend confirms it. Only the app shell and static
  assets are cached.
- The install screen lives at `/install` (linked from the landing footer and Settings →
  Appearance). It uses `beforeinstallprompt` when the browser offers it and otherwise shows
  the per-platform “Add to Home screen” steps.
- Bump the `VERSION` constant in `public/sw.js` to invalidate old caches after a deploy.

## Theme

Light mode is the default; the palettes live as CSS variables at the top of
`src/styles.css` (`[data-theme='light']` / `[data-theme='dark']`) and every page, sidebar,
chart and badge reads from those tokens. The toggle in the top bar and in Settings →
Appearance stores the choice in the local `glowfix.prefs` entry, so it survives reloads and
sign-ins.

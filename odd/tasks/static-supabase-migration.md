# Feature: Static Site + Supabase Migration
Objective: Migrate CineLibre from Express + MySQL + local disk uploads to a 100% free static frontend (Netlify / Cloudflare Pages) backed by Supabase (Postgres, Auth, Storage).
Branch: `feat/static-supabase-migration` | Delivery strategy: `ask-on-risk` (forecast: ~550 authored changed lines) | Verification: Supabase SQL/advisors + static/browser checks (no existing automated test suite).

## Specs

- **S1 — Branch & ODD workflow:** "creemos un branch y vamos con un ciclo odd para migrar a sitio estatico que hable con supabase"
  - Scope: Work on `feat/static-supabase-migration` with ODD tracking (`odd/tasks/static-supabase-migration.md` + Engram mirror `odd/static-supabase-migration/tasks`) and work-unit commits.
- **S2 — Supabase Postgres schema, RLS & Storage:**
  - Scope: Replicate `movies` (movies & series), `seasons`, `episodes`, and `reports` tables in Postgres with RLS enabled on all `public` tables, proper indexes, and a `posters` Storage bucket.
  - [Assumption] Only `posters` are uploaded to Supabase Storage (matching current `server.js` `fileFilter` which only accepts `poster` images); movie/episode playback continues via `playback_type` (`direct` | `external`) and `playback_url`.
  - [Assumption] Admin authorization uses Supabase Auth (`email` + `password`) with `app_metadata.role = 'admin'` (never `user_metadata`) so `anon` and non-admin `authenticated` users cannot mutate catalog or read/update admin reports.
- **S3 — Static public frontend (`index.html`, `app.js`, `player.js`):**
  - Scope: Replace `fetch('/api/movies')`, `fetch('/api/movies/:id/seasons')`, `fetch('/api/seasons/:id/episodes')`, and `POST /api/reports` with Supabase JS client calls using the publishable/anon key.
  - Acceptance: Catalog loads from Supabase (with `MOVIES` demo fallback if unconfigured), series seasons/episodes load in the player modal, and user reports insert into `reports`.
- **S4 — Static admin panel (`admin.html`, `admin.js`, `admin-series.js`):**
  - Scope: Replace `/api/session`, `/api/login`, `/api/logout`, and `/api/admin/*` endpoints with Supabase Auth + Supabase Postgres queries + Supabase Storage (`posters` bucket upload/delete).
  - Acceptance: Admin logs in with Supabase Auth, manages movies, series, seasons, episodes, and report statuses, and uploads/replaces/deletes posters in `posters` bucket.
- **S5 — Static hosting & documentation:**
  - Scope: Add static redirect/header config (`_redirects` / `netlify.toml`) so `/admin` resolves cleanly on Netlify and Cloudflare Pages, and document setup/deployment in `README.md`.

## Tasks

- [x] **T1** (`S2`, route: `inline`, status: `done`): Author `supabase/schema.sql` with tables, constraints, indexes, RLS policies, and `posters` storage policies.
- [x] **T2** (`S3, S4`, route: `inline`, status: `done`): Add Supabase client/config modules (`assets/js/supabase-config.js`, `assets/js/supabase-client.js`) and wire `@supabase/supabase-js` in `index.html` and `admin.html`.
- [x] **T3** (`S3`, route: `inline`, status: `done`): Migrate public catalog and player (`assets/js/app.js`, `assets/js/player.js`) to Supabase queries.
- [x] **T4** (`S4`, route: `inline`, status: `done`): Migrate admin panel (`admin.html`, `assets/js/admin.js`, `assets/js/admin-series.js`) to Supabase Auth, DB, and Storage.
- [x] **T5** (`S5`, route: `inline`, status: `done`): Add static hosting config (`_redirects`, `netlify.toml`) and update `README.md`.
- [ ] **T6** (`S1-S5`, route: `inline`, status: `pending`): Apply schema to target Supabase project (upon user authorization) and run end-to-end verification + `get_advisors`.

## Log

- **L1 (2026-12-02):** User request: "creemos un branch y vamos con un ciclo odd para migrar a sitio estatico que hable con supabase"
- **L2 (2026-12-02):** Explored codebase via read-only explorer. Confirmed `server.js` uses MySQL (`movies`, `seasons`, `episodes`, `reports`, `admins`, `sessions`) and `multer` only accepts `poster` image uploads (`uploads/movies` is unused). Created branch `feat/static-supabase-migration` from `main`.
- **L3 (2026-12-02):** Engram mirror pending (`unknown_project` for `cinelibre`). Completed T1 (`333cba1`), T2 (`2ad05db`), T3 (`29c4640`), T4 (`acfebe4`), and T5 (`_redirects`, `netlify.toml`, `README.md`). All JS files passed `node --check` and zero `/api/` references remain in `assets/js/`. Awaiting user authorization for target Supabase project to execute T6.

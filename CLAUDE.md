# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is **yarn** (v1).

- `yarn dev` — Vite dev server (PWA/service worker is enabled in dev too)
- `yarn build` — `tsc -b && vite build` (type-checks first; output in `dist/`)
- `yarn preview` — serve the production build
- `yarn lint` — ESLint (flat config, `eslint.config.js`; `dist/` and `dev-dist/` are ignored)
- `yarn gen:types` — regenerate `src/types/database.types.ts` from the Supabase project (needs Supabase CLI login)

There is no test runner configured yet.

## What the app is

A mobile-first **PWA** for clients (customers) to log in, see the packinglists linked to them, and scan each volume's QR code (camera) to register its collection. Screens: Login → Home (list of packinglists with progress) → Coleta (`/packinglists/:id`: scanner + volumes split into collected/pending).

## Architecture

React 19 + TypeScript SPA, Vite, react-router-dom **data router** (`createBrowserRouter`).

- **Routing/auth**: `src/routes/index.tsx` defines routes; `src/routes/loaders.ts` holds the loaders. Auth is enforced in loaders (`requireSession()` throws `redirect('/login')`), not in components. The `app` layout route (`id: 'app'`) loads the `Session`; children read it with `useRouteLoaderData('app')`. Pages get their data via `useLoaderData()`, so there are no data-fetching effects.
- **Data layers**: `src/services/*` (`auth.ts`, `coletas.ts`) is what the UI/loaders call; it composes `src/api/*` (one file per table + `auth.ts`, `rpc.ts`), the raw Supabase request functions. Everything in `src/api` is wrapped by `unwrap()`/`toApiError()` in `src/api/errors.ts`, which throws `ApiError` with a `code` (`NOT_FOUND`, `CONFLICT`, `FORBIDDEN`, …). The client is `src/lib/supabase.ts`: it composes `@supabase/auth-js` + `@supabase/postgrest-js` directly (not `@supabase/supabase-js`, to keep Realtime/Storage/Functions out of the bundle; don't add it back), exports the `QueryData` type helper, and throws at import if `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` are missing (`.env.local`, gitignored). Session is persisted by auth-js; `getSession()` in services also loads the `perfis` row + cliente (one joined query, cached in memory for 60s and cleared on `signOut`, because layout and page loaders call it in parallel) and rejects inactive profiles. Admins (`app_metadata.role = 'admin'`, same rule as `eh_admin()` in the DB) don't need a `perfis` row: without one, `clienteId` is `null` and they see every client's packinglists (collecting is still rejected by RLS).
- **Performance conventions**: heavy pages are code-split with route `lazy` (keep the `loader` outside `lazy` so data loads in parallel with code); each screen should fetch with a single embedded PostgREST query (see `listPackinglistsComVolumes`), typed via `QueryData`; loaders use `comSessao()` so the data query runs in parallel with the profile query (it relies on RLS, then refines by `cliente_id`); list items are memoized (`VolumeItem`) and input state is kept out of the page component (`ManualForm`); don't split vendor libraries into separate chunks (measured: slower first paint); the splash markup in `index.html` and `components/Splash.tsx` must stay in sync. Measure Lighthouse only on `yarn build && yarn preview`, never on the dev server.
- **Database**: RLS isolates clients; tables have only `SELECT` (+ `INSERT` on `coletas`) granted to `authenticated` (`supabase/migrations/`). Inserting into `coletas` is rejected by RLS when the packinglist has `finalizado = true`. `supabase/seed.sql` holds the demo data (idempotent); writing to the hosted project via `supabase db query --remote=<ref>` needs `--yes` (production) — ask the user first.
- **Collection rules** live in `registrarColeta` (`src/services/coletas.ts`): result is a discriminated union (`coletado` | `ja_coletado` | `outra_packinglist` | `nao_encontrado` | `packinglist_finalizada`). Volumes already loaded on screen take a fast path (already collected → no request; pending → just the `INSERT`, falling back to the lookup queries if RLS rejects it). A volume from another client's packinglist is invisible through RLS and reported as `nao_encontrado`. `coletas.volume_id` is unique in the DB, so a double scan is `CONFLICT`, mapped to `ja_coletado`. Manual entry (`manual: true`) also accepts the volume `id` (digits only, printed below the QR); camera scans match `qr_code` only.
- **Scanner**: `src/components/QrScanner.tsx` wraps `qr-scanner` (native `BarcodeDetector` when available, otherwise a Web Worker). Each mount creates its own `<video>` and destroys it on cleanup, so StrictMode double-mounts are safe. The library reports every start failure as "Camera not found", so the component probes `getUserMedia` to pick the error message. Camera only works on HTTPS or localhost. The Coleta page debounces repeat scans of the same code (2.5s) and ignores scans while a request is in flight.
- **QR test page**: `/dev/qrcodes` (dev builds only) renders the QR of every volume the logged user can see; a volume's QR content is its `qr_code` (e.g. `PL1001-V003`).
- **PWA**: `vite-plugin-pwa` configured in `vite.config.ts` (manifest, `autoUpdate`); icons in `public/` (generated from `public/icon.svg`); registered in `src/main.tsx`.
- Import alias `@` → `src/` must be kept in sync between `vite.config.ts` and `tsconfig.app.json`.
- Types: `src/types/database.types.ts` is generated (don't edit); `src/types/index.ts` exports `Tables`/`TablesInsert`/`TablesUpdate` helpers.

## Version pins to respect

- **TypeScript is pinned to `~5.9`**: `typescript-eslint` does not support TS 7 yet, so don't bump TypeScript without bumping typescript-eslint.
- **ESLint is on v9** (`eslint` and `@eslint/js`): `eslint-plugin-react` is incompatible with ESLint 10.
- TS config is split into `tsconfig.app.json` (src) and `tsconfig.node.json` (`vite.config.ts`), referenced from `tsconfig.json`.

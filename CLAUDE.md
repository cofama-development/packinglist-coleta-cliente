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
- **Two data layers — currently only the mock one is used**:
  - `src/services/*` is what the UI calls (`auth.ts`, `coletas.ts`). Today it is backed by `/mocks` (root folder, alias `@mocks`), with coletas and session persisted in `localStorage` (`pl:mock:coletas`, `pl:session`). `USING_MOCKS` in `src/services/config.ts` toggles demo-only UI (demo credentials, QR test page, reset button).
  - `src/api/*` are the real Supabase request functions (one file per table + `auth.ts`, `rpc.ts`), all wrapped by `unwrap()`/`toApiError()` in `src/api/errors.ts`, which throws `ApiError` with a `code` (`NOT_FOUND`, `CONFLICT`, `FORBIDDEN`, …). The Supabase client is `src/lib/supabase.ts` and throws at import if `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` are missing — so **do not import `@/api` (index) or `@/lib/supabase` from code that runs in mock mode**; import `@/api/errors` directly (it only imports types).
  - Migrating to Supabase = reimplement the functions in `src/services/*` on top of `src/api/*`, keeping the same signatures/return types (`ResultadoColeta`, `PackinglistDetalhe`, …) so pages/loaders don't change.
- **Collection rules** live in `registrarColeta` (`src/services/coletas.ts`): result is a discriminated union (`coletado` | `ja_coletado` | `outra_packinglist` | `nao_encontrado`). A volume from another client's packinglist is reported as `nao_encontrado` (mirrors RLS, doesn't leak). `coletas.volume_id` is unique in the DB, so a double scan is `CONFLICT` there.
- **Scanner**: `src/components/QrScanner.tsx` wraps `html5-qrcode`. It serializes stop→start through a module-level `teardown` promise to survive StrictMode double-mounts. Camera only works on HTTPS or localhost. The Coleta page debounces repeat scans of the same code (2.5s) and ignores scans while a request is in flight.
- **Mocks**: `/mocks` mirrors the DB schema (typed with `Tables<...>` from `@/types`). QR content of a volume is its `qr_code` (e.g. `PL1001-V003`); `/dev/qrcodes` renders them for testing.
- **PWA**: `vite-plugin-pwa` configured in `vite.config.ts` (manifest, `autoUpdate`); icons in `public/` (generated from `public/icon.svg`); registered in `src/main.tsx`.
- Import aliases `@` → `src/` and `@mocks` → `mocks/` must be kept in sync between `vite.config.ts` and `tsconfig.app.json`.
- Types: `src/types/database.types.ts` is generated (don't edit); `src/types/index.ts` exports `Tables`/`TablesInsert`/`TablesUpdate` helpers.

## Version pins to respect

- **TypeScript is pinned to `~5.9`**: `typescript-eslint` does not support TS 7 yet, so don't bump TypeScript without bumping typescript-eslint.
- **ESLint is on v9** (`eslint` and `@eslint/js`): `eslint-plugin-react` is incompatible with ESLint 10.
- TS config is split into `tsconfig.app.json` (src + mocks) and `tsconfig.node.json` (`vite.config.ts`), referenced from `tsconfig.json`.

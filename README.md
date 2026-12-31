# no folded corners

A mobile-first reading tracker, highlight journal, and year-in-review generator built with React, TypeScript, Vite, Clerk, and Supabase.

## Features

- **Editorial Splash & Guest Mode:** Start reading immediately in Guest Mode (`localStorage`), or sign in with Clerk to sync across devices with automatic guest-to-cloud migration.
- **Reading Dashboard:** Juggle multiple currently-reading books with swipeable shelf tabs, track your yearly book goal, and view your 12-month completed graph and pace forecast.
- **Library & Shelves:** Organize books across *Reading now*, *Want to read*, *Completed*, and *Abandoned* with year filters, sorting, list/grid views, ratings, and notes.
- **Automatic Book Metadata:** Live search and background enrichment via Open Library with Google Books fallback for covers, page counts, and genres.
- **Highlights & Discovery:** Save passages with chapter/page references, reflections, tags, favorites, and optional curated discovery quotes.
- **`[Year] Bookmarked`:** Hidden year-in-review easter egg at the foot of Library that generates a shareable 9:16 PNG story card.
- **Portable Backups:** Full JSON export/import works in both Guest Mode and signed-in cloud mode.

## Getting Started

1. Copy `.env.example` to `.env.local` and fill in your Clerk and Supabase publishable keys:

   ```bash
   cp .env.example .env.local
   ```

2. Install dependencies and start the dev server:

   ```bash
   npm install
   npm run dev
   ```

*(Running without `.env.local` automatically falls back to local-only Guest Mode.)*

## Clerk + Supabase Setup

Database migrations live in `supabase/migrations/`. To connect Clerk and Supabase via native Third-Party Auth:

1. Ensure Clerk session tokens include `"role": "authenticated"`.
2. In the Supabase Dashboard under **Authentication → Third-Party Auth**, add **Clerk** with your Clerk instance domain.

## Environments & Deployment

- **`dev` branch → GitHub Pages:** Automatically linted and deployed via `.github/workflows/deploy.yml` (`VITE_APP_ENV=development`, `noindex`, dev tools enabled).
- **`main` branch → Vercel Production:** Configured via `vercel.json` (`VITE_APP_ENV=production`, `VITE_ENABLE_DEV_TOOLS=false`, `VITE_BASE_PATH=/`).

## Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Type-check and build for production
- `npm run preview` — Preview the production build locally
- `npm run lint` — Run Oxlint checks

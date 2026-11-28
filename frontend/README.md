# Frontend (TanStack Start + Vite)

CareerAtlas web app: React 19, TanStack Router and Query, Tailwind CSS, deployed as a Cloudflare Worker.

## Setup

```bash
cp .env.example .env        # fill in the VITE_ variables
npm install                 # or bun install
npm run dev                 # http://localhost:8080
```

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend URL, e.g. `http://localhost:8000` |
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The public **anon/publishable** key. Never the service key: everything `VITE_` ships to the browser |
| `VITE_GITHUB_CLIENT_ID` | GitHub OAuth app (repo analysis) |
| `VITE_DISABLE_AUTH`, `VITE_DEV_USER_ID` | Local only: skip Google sign-in (pair with the backend's `DEV_BYPASS_AUTH`) |
| `VITE_SENTRY_DSN` | Optional error tracking |

For production builds, put the same variables in `.env.production` (not committed).

## Build and deploy

```bash
npm run build               # emits dist/client + dist/server
npx wrangler deploy -c dist/server/wrangler.json
```

Deploy the generated `dist/server/wrangler.json`, not the root `wrangler.jsonc`: wrangler would re-bundle the source and fail on TanStack's build-time virtual modules. Local builds are memory-heavy: `NODE_OPTIONS=--max-old-space-size=6144 npm run build`.

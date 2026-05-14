# Deploy to Vercel

## 1. Push the repo to GitHub (one-time)
The Lovable project syncs automatically when GitHub is connected — use **Github → Connect to GitHub** in Lovable.

## 2. Import the project on Vercel
1. Go to https://vercel.com/new and select the GitHub repository.
2. Framework preset: **Vite** (auto-detected via `vercel.json`).
3. Build command: `vite build` · Output: `dist` (already in `vercel.json`).

## 3. Environment variables (Project → Settings → Environment Variables)
Copy these from `.env` (they are public/anon keys, safe to expose to the browser):

| Name | Value |
|------|-------|
| `VITE_SUPABASE_URL` | `https://nswmzmrfripnoaoktcus.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | (publishable / anon key from `.env`) |
| `VITE_SUPABASE_PROJECT_ID` | `nswmzmrfripnoaoktcus` |

Set scope to **Production**, **Preview**, and **Development**.

## 4. Deploy
Click **Deploy**. SPA routing, asset caching, and the Vite build are pre-configured in `vercel.json`.

## 5. After first deploy
- Add the Vercel domain (e.g. `your-app.vercel.app`) to **Lovable Cloud → Authentication → URL Configuration → Site URL & Redirect URLs**, otherwise email/password and OAuth flows will reject the redirect.
- Edge Functions and the database stay on Lovable Cloud — Vercel only hosts the static frontend.

## Notes
- Backend (database, auth, edge functions) remains on Lovable Cloud and is reached via the Supabase JS client at runtime.
- No server-side rendering — the app is a pure SPA.
- The `vercel.json` rewrite ensures deep links like `/teacher/journal` work on refresh.

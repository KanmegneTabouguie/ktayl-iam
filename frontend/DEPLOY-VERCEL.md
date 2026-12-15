# Frontend deploy — Vercel

The Next.js frontend runs on **Vercel** (0 box RAM); the backend stays on the box (`iam.kanmegne.com`).
The browser is single-origin on the Vercel domain: `next.config.ts` **rewrites `/api/*` → the backend**
(server-side proxy), so the OIDC session cookie lands on the Vercel origin.

## 1. Deploy (your Vercel account)
```bash
cd frontend
npx vercel login          # once
npx vercel link           # pick/create the project (scope = your account)
# set the backend origin the rewrite proxies to (prod):
npx vercel env add BACKEND_API_ORIGIN production   # value: https://iam.kanmegne.com
npx vercel --prod         # deploy → prints the production URL, e.g. https://ktayl-iam.vercel.app
```
Note the **production URL** (or set a custom domain in the Vercel dashboard). Call it `<FE>` below.

## 2. Wire the OIDC + CORS to `<FE>` (I do this once you give me `<FE>`)
The session cookie must land on the Vercel origin, so the OIDC callback has to go through `<FE>`:
- **Box** `~/ktayl-iam/.env.prod`:
  - `KTAYL_IAM_FRONTEND_URL=<FE>`              (CORS allow-list + post-login redirect)
  - `AUTHENTIK_CALLBACK_URL=<FE>/api/auth/callback`  (so the callback lands on the Vercel origin)
  then `docker compose -f docker-compose.prod.yml --env-file .env.prod up -d`.
- **Authentik** (`ak-shell`): add `<FE>/api/auth/callback` to the `ktayl-iam` provider's redirect URIs.

## 3. Verify
- Open `<FE>` → "Sign in with Authentik" → login (kanmegnea + TOTP) → lands back **authenticated** on `<FE>`
  (you're in **Platform Admins** → admin UI: catalog with read/write roles, requests, etc.).
- `<FE>/api/health` → 200 (proves the rewrite reaches the backend).

> Why the callback goes through `<FE>` and not `iam.kanmegne.com`: the session cookie is host-only; it must be
> set on the origin the browser uses for `/api` (the Vercel one, via the rewrite). Pointing the callback at
> the backend host would strand the cookie on the wrong domain.

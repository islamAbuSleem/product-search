# Clerk production setup

The app reads Clerk configuration only from environment variables:

| Variable | Where it is used |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Browser and server. Inlined at build time. |
| `CLERK_SECRET_KEY` | Server only. Runtime secret. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Sign-in route (`/sign-in`). |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Sign-up route (`/sign-up`). |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Post sign-in redirect (`/`). |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Post sign-up redirect (`/`). |

`lib/env.ts` logs an error in production when the publishable key still starts
with `pk_test_` or the secret key still starts with `sk_test_`. It never logs a
key value and it never crashes the build. Redirect paths are relative, so the
same values work on the production domain. `ClerkProvider` and `proxy.ts` do not
hardcode a host; the host comes from the request and from the Clerk dashboard
settings.

Never commit keys. `.env*` is gitignored; `.env.example` is the only tracked env
file and keeps empty values.

## 1. Create the Clerk production instance

1. Open the Clerk dashboard for the project.
2. Use the instance switcher and choose **Create production instance**.
3. A production instance requires a custom domain that you own (for example
   `your-domain.com`). Clerk will serve its frontend API from a subdomain such
   as `clerk.your-domain.com`.
4. Complete the production checklist Clerk shows.

## 2. Add the domain and DNS records

1. In the production instance, open **Domains** and add your domain.
2. Clerk lists the DNS records it needs. Copy every record it shows into your
   DNS provider with the exact type, name, and value.
3. Wait for Clerk to verify the records. This can take minutes or hours.

## 3. Set the keys

Copy the production keys from the Clerk dashboard (API keys page):

- Publishable key: starts with `pk_live_`.
- Secret key: starts with `sk_live_`.

Set the publishable key as a build-time variable, because it is inlined into the
client bundle:

```bash
export NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="<your pk_live_ key>"
```

Set it in the shell, CI, or a local untracked `.env.production.local` before the
build. Do not add it to a committed file.

Set the secret key as a Cloudflare Worker secret:

```bash
wrangler secret put CLERK_SECRET_KEY
```

Paste the `sk_live_` value when prompted. In the Cloudflare dashboard this is
**Workers & Pages -> product-search -> Settings -> Variables and Secrets**, where
the value must be an encrypted secret, not a plain-text variable. If you deploy
with `cf deploy --secrets-file`, put the secret in that file instead.

## 4. Check redirect URLs and allowed origins

`.env.example` already uses the correct relative paths:

```dotenv
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/
```

In the Clerk dashboard for the production instance:

1. Set the home URL to `https://your-domain.com`.
2. Add `https://your-domain.com` to allowed origins.
3. Add `https://your-domain.com/sign-in`, `https://your-domain.com/sign-up`,
   and `https://your-domain.com/` to allowed redirect URLs.
4. Keep the sign-in and sign-up paths matching the env values above.

## 5. Redeploy

Rebuild with the production publishable key in the environment, then deploy:

```bash
npm run build:vinext
npx cf deploy
```

If you deploy with Wrangler directly, run `wrangler deploy` instead. A rebuild is
required after changing `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`; changing only
`CLERK_SECRET_KEY` needs the new secret and a fresh Worker deployment.

## 6. Test on the live domain

1. Open `https://your-domain.com`.
2. Sign up with a test account, then sign in and sign out.
3. Open the protected page (`/my-searching`) while signed out and confirm it
   redirects to sign-in.
4. In the browser devtools Network tab, confirm Clerk requests go to your
   production frontend API domain, not `clerk.accounts.dev`.
5. Check the Worker logs: there must be no `[env] Clerk is using a development`
   error.

## Rollback

Restore the previous Worker env values and redeploy the previous build. If a key
was exposed, rotate it in the Clerk dashboard before redeploying.

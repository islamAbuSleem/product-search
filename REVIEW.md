# REVIEW.md

## 1. Project summary

Product Search (repo name "product-mining") is a Next.js 16 App Router application in TypeScript, styled with Tailwind. It deploys as a single Cloudflare Worker through vinext and `@vinext/cloudflare`: build with `npm run build:vinext`, publish with `npm run deploy:vinext` (or `wrangler deploy`). There is no separate backend or Render service; the API routes (`/api/search`, `/api/saved-searches`) run in the same Worker.

Auth is Clerk (`proxy.ts` middleware plus `ClerkProvider`). App state (saved searches, followed products, search config) lives in Sanity, with the Studio at `/studio`. Search results, recent-deal indexes and activity counters live in the `DEALS_KV` KV namespace. Product search uses SerpAPI (Google Shopping) and OpenRouter. PostHog records analytics events.

## 2. Priorities

Review in this order:

1. **Runtime errors that only appear on Cloudflare/vinext.** Node-only APIs (`fs`, `path` assumptions, Buffer-only code), `next/image` `getImageProps` inside Server Components, direct `cloudflare:workers` imports that break the Node build, and anything that assumes a full Node runtime instead of the Worker runtime.
2. **Auth and authorization on every private route and API endpoint.** Check `/my-searching`, `/analytics`, `/api/saved-searches` and any new private route. Confirm the check runs server-side in the page or route itself (`auth()`), not only in client code or middleware.
3. **Data leaks across users.** Sanity queries must filter by the Clerk user id. KV keys, API responses and analytics must not expose another user's raw queries or saved data. Global aggregates are fine; raw query strings are owner-only on `/analytics`.
4. **Secrets or keys in code or logs.** No real keys committed, no key values in `console` output or error messages, no server secret in a `NEXT_PUBLIC_` variable or client bundle.
5. **Unvalidated input.** Request bodies, route params, search params, and LLM/SerpAPI output must be validated (Zod where the project already uses it) before use or rendering.
6. **Missing error handling that can cause a 500.** External calls (SerpAPI, OpenRouter, Sanity, KV) need try/catch, timeouts or fallbacks so a source failure degrades instead of crashing.

## 3. Severity

- **critical** = security, data leak, or crash on a main page.
- **warning** = bug or edge case.
- **info** = nit.

Do not report formatting or naming nits.

## 4. Skip

- lockfiles
- generated files (`.next`, `.cloudflare`, `.vinext`, `dist`, `next-env.d.ts`, generated types)
- images
- `context/*.md` docs

## 5. Verification

These should pass: `npm run lint`, `npx tsc --noEmit` (or `npm run typecheck`), and `npm run build:vinext`. Run `npm run build` too when routes, config or server modules change.

Flag any PR that changes runtime behavior without checking these commands, and any PR that has no manual test note for behavior that only shows up at runtime (auth redirects, KV persistence, external API failures).

## 6. Summary style

Keep the summary short. List critical items first. If there are none, say clearly: "No critical issues found." Then list warnings, then info.

## 7. Sub-agents

Use 0 for tiny or docs-only PRs, 1 for a focused PR under ~300 changed lines, and more only for large cross-cutting PRs that touch several subsystems at once.

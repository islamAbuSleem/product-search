# Implementation Prompt: Deal flow + persistent product pages

## Goal

Fix the broken search-to-product flow: detail pages must resolve server-side after a search, deal cards must open the exact external listing, results must survive a reload or a fresh tab, duplicates must be removed, product cards must show images, and empty submissions must not silently no-op.

Work on branch `fix/deal-flow-and-product-pages`. Do not push.

## Skills read

- `sanity-best-practices` — unchanged app-state model: Sanity holds only tracked searches and search config.
- `shape-your-agent` — unchanged search agent guardrails; grounding rules stay in the inline system prompt and the Sanity config.
- `node_modules/next/dist/docs/` — App Router server components, dynamic route params/searchParams promises, route handlers, `force-dynamic`.
- `vinext` README and `@cloudflare/config` types — bindings access through `cloudflare:workers`, `bindings.kv()`.

## Code inspected

- `app/api/search/route.ts` — LLM grounding path and fallback path; both called the in-memory `recordSearch` twice.
- `lib/search/recentCache.ts` — module-scope Maps; lost on isolate restart and on server restart.
- `app/products/[id]/page.tsx` — read products only from the in-memory cache.
- `components/deal-card.tsx` — a single `href` that the home page pointed at the product page, so `View Deal` never left the site.
- `components/OfferList.tsx` — external link overlay plus a product-page card with no external primary action.
- `app/page.tsx` — product cards had no thumbnail, always printed the description, and the submit button was enabled for empty input.
- `app/deals/page.tsx`, `app/deals/DealsGrid.tsx`, `app/merchants/[site]/page.tsx`, `app/my-searching/page.tsx`, `app/api/saved-searches/route.ts` — all read the in-memory cache synchronously.
- `lib/search/schema.ts` — `DealResult` / `ProductResult` Zod shapes.
- `cloudflare.config.ts` — only `OPENROUTER_MODEL` and `ASSETS` bindings.
- `tsconfig.json` — no `.cloudflare` exclusion.
- `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md` — `turbopackIgnore` leaves runtime-only imports unbundled.

## Decisions and assumptions

1. **Storage**: add a server-only `lib/search/storage.ts` with a small JSON store:
   - Uses the `DEALS_KV` Workers KV binding when `cloudflare:workers` is available.
   - Falls back to a module-scope memory map for `next dev` (no Workers runtime).
   - `put` uses a 7-day `expirationTtl`.
   - KV failures log and fall back to memory rather than failing the search.
2. **Keys**: the search route renumbers results after dedupe so every deal is `deal-<n>` and every product is `product-<n>`; those exact ids are the KV keys, the response ids, and the product-page URL ids.
3. **Envelope**: store the full validated result plus the originating query and `createdAt`; products also store `offerIds` so the detail page can list real offers, deals store `productId` so `/deals` and merchant pages can link back.
4. **Indexes**: two KV index keys (`index:deals`, `index:products`) hold recent ids so `/deals`, merchant pages, and My Searching keep working after an isolate restart. Index entries are trimmed (120 deals / 60 products) and share the 7-day TTL.
5. **Write before response**: `recordSearchResults()` is awaited before `Response.json(...)` in both the grounded and fallback paths.
6. **Product page**: server component; loads `product-<id>` and the optional `?offer=` deal server-side; primary offer defaults to the cheapest offer; renders merchant, price, original price, discount badge, description, key features, product thumbnail, and a primary `View at merchant` button to the exact deal URL (`target="_blank"`, `rel="noopener noreferrer"`). Invalid/expired ids render the existing empty state.
7. **Deal cards**: `DealCard` takes `dealUrl` (external) plus optional `productHref` (internal). `View Deal` is the external primary action; `View product` is the internal secondary link. Home passes PostHog click-out and follow callbacks into the card.
8. **Dedupe**: `dedupeDeals` groups by normalized title + merchant and keeps the cheapest, preserving the source URL; `dedupeProducts` groups by normalized title and merges thumbnails/features. Counts and store counts are computed after dedupe.
9. **Product cards**: top image block with the same `h-48`/placeholder treatment as deal cards; description renders only when it differs from `keyFeatures[0]`.
10. **Empty query**: `Mine Data` is disabled while the trimmed input is empty (or loading) and an inline `Type a product to search` hint is shown; the handler still guards empty and short input.
11. **Cloudflare**: add `DEALS_KV: bindings.kv()` to `cloudflare.config.ts`. `cf deploy` provisions it.
12. **Types**: add `types/cloudflare-workers.d.ts` for the runtime import and exclude generated `.cloudflare` types from `tsconfig` so their duplicate `env` declaration does not clash.
13. **Out of scope**: no product/offer persistence in Sanity, no custom storefront, no schema changes, no search prompt changes, no pushes.

## Files to touch

- Add: `lib/search/storage.ts`, `types/cloudflare-workers.d.ts`, `prompts/fix-deal-flow-and-product-pages.md`.
- Add/modify: `lib/search/dedupe.ts`.
- Modify: `app/api/search/route.ts`, `app/api/saved-searches/route.ts`, `app/page.tsx`, `components/deal-card.tsx`, `components/OfferList.tsx`, `app/products/[id]/page.tsx`, `app/deals/page.tsx`, `app/deals/DealsGrid.tsx`, `app/merchants/[site]/page.tsx`, `app/my-searching/page.tsx`, `cloudflare.config.ts`, `tsconfig.json`.
- Delete: `lib/search/recentCache.ts` (replaced by `storage.ts`).

## Security

- KV access stays inside server modules; no binding or token reaches the browser.
- Deal URLs remain the exact source URLs; no shortening, wrapping, or synthesis.
- `rel="noopener noreferrer"` on every external listing link.
- Search output still crosses the boundary only after Zod validation.
- No secrets committed; `.env.local` / `.dev.vars` remain ignored.

## Acceptance criteria

- `POST /api/search` writes `deal-<n>` and `product-<n>` entries (full JSON, 7-day TTL) before returning.
- Reload and fresh-tab `/products/product-0?offer=deal-0` render the product and selected offer without re-running the search.
- `View Deal` opens the exact merchant listing in a new tab; `View product` stays internal.
- Duplicate title + merchant deals collapse to the cheapest one; duplicate product titles collapse.
- Product cards show thumbnails and do not repeat the first key feature as the description.
- Empty submit does nothing silently: button is disabled and the hint is visible.
- `npm run typecheck`, `npm run lint`, and `npm run build` pass.
- No new browser console errors during the manual test.

## Checks

- `npm run typecheck`
- `npm run lint`
- `npm run build`
- `npm run dev` and manual flow.

## Manual test steps

1. Run `npm run dev`, search `wireless earbuds under $50`.
2. Confirm the results show deals with thumbnails and no duplicate merchant/title pairs.
3. Click `View Deal`; confirm the new tab is the merchant listing and the URL matches the source.
4. Click `View product`; confirm the detail page shows the product, price, original price, discount badge, description, features, and `View at merchant`.
5. Reload the detail page and open it in a fresh tab; confirm it still resolves.
6. Confirm product cards show an image and no duplicated description sentence.
7. Clear the input; confirm `Mine Data` is disabled and `Type a product to search` is visible.
8. Check the console for new errors.

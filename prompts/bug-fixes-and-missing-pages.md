# Implementation Prompt: Bug fixes + missing pages (deals, my-searching, analytics, product, merchant)

## Goal

Close the gap between the current state and AGENTS.md §1: deliver the four missing product surfaces (deals, my-searching, analytics, product page) plus the merchant surface, and fix the correctness/security bugs the audit found in the existing search path. Keep the same design tokens, components, and server/client boundaries. Do not redesign anything.

## Skills read

- `sanity-best-practices` — `defineLive` + `sanityFetch` for read paths on private dataset, `readClient` for read-with-token, `serverClient` only for writes inside route handlers.
- `shape-your-agent` — not relevant for UI work; search agent is already shipped.
- `node_modules/next/dist/docs/` — App Router server vs client component boundaries, route handlers, middleware (`proxy.ts`) matcher behavior in Next 16, dynamic routes (`[id]`), `notFound()`, `useSearchParams` client pattern, `Suspense` for streaming UI.

## Code inspected

- `app/page.tsx:1-268` — home search shell; hero, count + sort, deal cards, product cards, save/follow buttons.
- `app/api/search/route.ts:1-169` — search route; reads `searchConfig`, calls SerpAPI first then mock fallbacks, runs OpenAI/OpenRouter, validates with Zod, grounds every deal against `rawListings`.
- `app/api/saved-searches/route.ts:1-66` — Clerk-gated POST that upserts `trackedSearch.<userId>`.
- `lib/search/{schema,systemPrompt,ranking,adapters}/*` — Zod schemas, system prompt, ranking, three merchant adapters (all mock) + SerpAPI.
- `sanity/lib/{client,serverClient,live}.ts` — public client, write-with-token client, read-with-token client, `sanityFetch`/`SanityLive`.
- `sanity/lib/queries/searchConfig.ts` — GROQ for `searchConfig` singleton.
- `sanity/schemaTypes/documents/{trackedSearch,searchConfig,product}.ts` — schema shapes.
- `sanity/structure.ts` — Studio singletons + lists.
- `components/layout/{top-nav,nav-links,page-shell,footer}.tsx`, `components/deal-card.tsx`, `components/ui/*` — presentational layer.
- `proxy.ts` — `clerkMiddleware()` with no `createRouteMatcher`; all routes public.
- `app/layout.tsx` — ClerkProvider + Inter font + Material Symbols link; no PostHog.
- `package.json` — no `posthog-js` dependency.
- `.env.example` — no `NEXT_PUBLIC_POSTHOG_*` keys.
- `prompts/search-experience-live.md`, `prompts/product-mining-sanity-model.md`, `prompts/design-system.md` — prior approved plans.
- `design/{search_experience,deals_offers,my_searching_history,refined_deal_card_layout,product_analytics_dashboard,product_mining,inputs_form_elements_system,typography_headings_system}/screen.png` — reference visuals.

## Decisions and assumptions

1. **Page set**: build `/deals`, `/my-searching`, `/analytics`, `/products/[id]`, `/merchants/[site]`. `/deals` is public; `/my-searching` is Clerk-gated via Next middleware matcher; `/analytics` is public and renders a PostHog embed (per §7 "presentational only" + the analytics dashboard reference); `/products/[id]` and `/merchants/[site]` are public read-only.
2. **Product page data**: `/products/[id]` resolves a product from the latest search result (in-memory on the server) keyed by the same `product-${i}` id the search route produces. A real product model is out of scope (§1: "build nothing beyond that"). The page accepts `?offer=<dealId>` and highlights that offer. If the product isn't in the in-memory cache, the page renders a "product not yet discovered" empty state that links back to `/`.
3. **Merchant page data**: `/merchants/[site]` reads from a tiny in-memory merchant list (`lib/search/merchants.ts`) with one row per supported source (Amazon, eBay, Walmart). Each row has display name, base URL, and a description. Renders the latest deals for that merchant by re-running the same source adapter against a curated "browse" query (top categories). This keeps the page coherent without persisting products.
4. **Deals page**: lists all recent deals across all merchants. No per-user state. Pulls from a shared in-memory "recent deals" cache populated by the search route on each request. Renders count header + sort + grid of `DealCard`.
5. **My Searching page**: Clerk-gated. Reads `trackedSearch.<userId>` via server-side `serverClient.fetch` (the read path, since the data is private). Renders two sections: "Saved searches" (chips with the query string, click re-runs the search via `/?q=...`) and "Followed products" (list, click navigates to `/products/[id]`).
6. **Analytics page**: public, presentational. Loads PostHog browser SDK on the client only. Renders the PostHog toolbar embed (`<PostHogToolbar />`) plus a few stat cards wired to PostHog insights via `posthog.capture` events already fired on the home page. No server-side PostHog API.
7. **Bug fix — `reply` rendering**: replace `dangerouslySetInnerHTML` at `app/page.tsx:257` with `<ReactMarkdown>` from `react-markdown` (already in `package.json:22`). Sanitize not required because the system prompt restricts output and the field is opt-in.
8. **Bug fix — `handleFollow` Sanity ref**: the existing `productId` is a runtime string like `product-0`, not a real Sanity doc id. Switch to a string-array follow list on `trackedSearch`: rename `followedProducts` to `followedProductIds: string[]`. Update schema, typegen, GROQ, route, and UI. Use a transaction-safe patch.
9. **Bug fix — PostHog init**: add `posthog-js` dep, init in a client component mounted in `app/layout.tsx`, capture the existing events (`search_performed`, `product_followed`) through the real client, plus add `catalog_viewed`, `product_viewed`, `deal_click_out`. Use `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` from `.env.example`.
10. **Bug fix — middleware gate**: add `createRouteMatcher(['/my-searching(.*)'])` and `auth.protect()` inside `clerkMiddleware` so the page is server-side gated before the React tree renders. Leave `/studio` ungated (Sanity has its own auth).
11. **Bug fix — `live.ts` usage**: the search route currently calls `readClient.fetch` directly. Wrap it with `sanityFetch` from `defineLive` so the route benefits from tag-based revalidation. Add `<SanityLive />` to `app/layout.tsx` inside `<ClerkProvider>`.
12. **Bug fix — adapters**: keep the mock adapters as the no-key fallback per §13 ("verify against the live online sources" — fall back when no key). Add a clear comment that they exist only for dev when `SERPAPI_KEY` is absent, and label their output as `source: "mock:<merchant>"` so the UI can badge it.
13. **Out of scope**: standalone Studio workspace split, real product persistence, custom storefront, AI prompt rewrites, mobile app, push notifications, billing.

## Files to add

- `app/deals/page.tsx` — server component, fetches recent deals (see §14), renders count + sort + grid.
- `app/my-searching/page.tsx` — server component, Clerk `auth()` check, reads `trackedSearch.<userId>`, renders saved + followed sections. Empty state for new users.
- `app/my-searching/layout.tsx` — thin layout that re-uses the global nav + footer.
- `app/analytics/page.tsx` — server component shell with a `<AnalyticsClient />` island.
- `app/analytics/AnalyticsClient.tsx` — client component that initializes PostHog and renders the toolbar + stat cards reading from `posthog.get_property` and capturing a `analytics_viewed` event.
- `app/products/[id]/page.tsx` — server component, resolves product from in-memory cache, renders hero, product details, and the offer list with the offer matching `?offer=<dealId>` highlighted.
- `app/merchants/[site]/page.tsx` — server component, renders merchant header + recent deals grid for that site.
- `lib/search/recentCache.ts` — small in-memory ring buffer (max 100 entries) for last deals + products, populated by the search route, read by the deals/products/merchants pages. Lives in module scope; cleared on server restart (acceptable per §1 "no persistence").
- `lib/search/merchants.ts` — static list of supported merchants.
- `components/PostHogProvider.tsx` — client provider that initializes `posthog-js` from `NEXT_PUBLIC_POSTHOG_KEY`.
- `components/OfferList.tsx` — shared component used by product page; takes `offers: DealResult[]` + `highlightId?: string`.
- `components/SearchChips.tsx` — client component that renders saved-search chips and on click navigates to `/?q=<query>`.
- `components/EmptyState.tsx` — shared empty-state card matching the home page's empty state styling.
- `app/api/posthog/route.ts` — **not added.** Browser uses `posthog-js`; no server proxy needed for the embed. Skip.

## Files to change

- `package.json` — add `posthog-js`. No other deps.
- `.env.example` — append `NEXT_PUBLIC_POSTHOG_KEY=`, `NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com`.
- `app/layout.tsx` — add `<PostHogProvider>` and `<SanityLive />` inside `<ClerkProvider>`.
- `proxy.ts` — switch to `clerkMiddleware((auth, req) => { if (isProtected(req)) auth().protect() })` with `createRouteMatcher(['/my-searching(.*)'])`.
- `app/page.tsx` — replace `dangerouslySetInnerHTML` with `<ReactMarkdown>`, use real `posthog.capture`, add `deal_click_out` capture, route "View Deal" to `/products/[id]?offer=<dealId>` (the product page, per §7) which itself has a "Buy on <merchant>" button that opens the exact listing URL.
- `app/api/search/route.ts` — populate `recentCache` before returning. Pass `productId` resolution through to clients unchanged.
- `app/api/saved-searches/route.ts` — change `productId` body field to validate against the in-memory cache (only allow following known ids), append to `followedProductIds: string[]` (new field).
- `sanity/schemaTypes/documents/trackedSearch.ts` — replace `followedProducts` (array of references) with `followedProductIds: string[]`. Keep `savedSearches` as-is.
- `sanity/structure.ts` — unchanged.
- `sanity/lib/queries/searchConfig.ts` — unchanged.
- `lib/search/adapters/{amazon,ebay,walmart}.ts` — set `site: "Amazon" | "eBay" | "Walmart"` (already correct) and add a `source` field `"mock:<merchant>"` for downstream labeling.
- `lib/search/adapters/types.ts` — add optional `source?: "live" | "mock:<merchant>"`.
- `lib/search/ranking.ts` — unchanged.

## Requirements

- `/deals` is public, shows count header "Found N deals across M stores" + sort control (Relevance / Price low→high / Discount %) + grid of `DealCard`. Empty state when cache is cold: "No deals yet — run a search" with link to `/`. Reuses existing design tokens, no new components beyond what's listed.
- `/my-searching` is Clerk-gated. Shows saved queries as chips (click → `/?q=...`) and followed products as a list (click → `/products/[id]`). Signed-out visitors get redirected to `/sign-in?redirect_url=/my-searching` (Clerk default).
- `/analytics` is a public presentational page. Renders the analytics dashboard reference layout with metric cards, a chart panel (SVG polyline using the same `sparkline` token), a top-queries table, retailer bars. All numbers are placeholders (`—`) for now; the live numbers will come from PostHog when configured. Captures `analytics_viewed` and `deal_click_out` via PostHog if available.
- `/products/[id]` resolves a product from the in-memory cache. Renders title, category, key features, description, thumbnail, and a list of offers for that product. If `?offer=<dealId>` matches one offer, that offer card is highlighted (border + ring). The buy action on each offer opens the exact listing URL returned by the source, in a new tab, with `rel="noopener noreferrer"`.
- `/merchants/[site]` shows merchant header (name, base URL, description, supported-categories chip list) and a grid of recent deals for that merchant (last 12). 404 if `site` is not in the merchant list.
- All five new pages are responsive (per §3): stack columns on mobile, hide or collapse sidebars, keep desktop pixel-faithful to the references where they exist.
- All pages reuse existing components (`TopNav`, `Footer`, `PageShell`, `DealCard`, `Button`, `Input`, `Icon`, `Badge`, `Select`, `Card`, `FilterGroup`, `DataTable`, `Sparkline`, `StatusIndicator`). No new design tokens.

## Security considerations

- PostHog key is `NEXT_PUBLIC_*` and may reach the browser (per §12). `POSTHOG_API_KEY` (private) is **not** introduced because we have no server-side capture in this PR.
- Clerk secret stays server-only; publishable key already public. `proxy.ts` `auth.protect()` runs on the server before any HTML is sent for `/my-searching`.
- `followedProductIds` is a `string[]` (not a Sanity reference), so it cannot dangle and cannot leak doc structure. Server still owns the write; browser only posts a string.
- `/products/[id]` and `/merchants/[site]` use `notFound()` from `next/navigation` for invalid input — no reflected content, no SQL, no Sanity writes.
- `react-markdown` replaces `dangerouslySetInnerHTML`; the search agent's system prompt restricts output and the route already validates with Zod.

## Acceptance criteria

- `npm run lint` and `npx tsc --noEmit` pass; `npm run build` succeeds.
- New pages render without console errors: `/deals`, `/my-searching` (signed-in only), `/analytics`, `/products/p-0` (after one search on `/` to seed the cache), `/merchants/Amazon`.
- `/my-searching` redirects to Clerk sign-in when signed-out.
- Search on `/` then click "View Deal" lands on `/products/<id>?offer=<dealId>` with the matching offer card highlighted; the "Buy on Amazon" button on that card opens the exact source URL.
- `app/page.tsx` no longer uses `dangerouslySetInnerHTML` for `data.reply`; it uses `react-markdown`.
- PostHog captures fire when `NEXT_PUBLIC_POSTHOG_KEY` is set; degrade silently when it is not.

## Checks to run

1. `npm run lint`
2. `npx tsc --noEmit`
3. `npm run build`
4. `npm run dev` — manual smoke below

## Manual test steps

1. `npm run dev`, open `http://localhost:3000/`.
2. Type "best noise cancelling headphones", click "Mine Data". Confirm cards render and "View Deal" navigates to `/products/p-0?offer=deal-0` with the offer highlighted.
3. Click "Save search" (signed-out → Clerk modal → sign in → click again). Then visit `/my-searching`. Saved query appears as a chip; clicking it returns to `/?q=best%20noise%20cancelling%20headphones`.
4. Click "Follow" on a product card. Visit `/my-searching` again. Followed product appears in the list; clicking it opens `/products/p-0`.
5. Visit `/deals` — grid populates from the same recent cache.
6. Visit `/merchants/Amazon` — Amazon-only grid renders; `/merchants/Unknown` → 404.
7. Visit `/analytics` — layout renders; if `NEXT_PUBLIC_POSTHOG_KEY` is set, the toolbar and event capture work.
8. Sign out, visit `/my-searching` → redirects to `/sign-in?redirect_url=/my-searching`.
9. Confirm `app/page.tsx` no longer contains `dangerouslySetInnerHTML` (grep check).

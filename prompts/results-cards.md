# Results cards — implementation prompt

## Goal
Improve the search results page on branch `design/results-cards` (from latest
`origin/main`, PR #14 dark theme) without changing search, data or analytics
behaviour. Stop before pushing / PR / merge / deploy for user review.

## Skills / docs read
- Repo `AGENTS.md`; user spec in this session (treated as the approved prompt).
- `app/globals.css` light/dark tokens (`savings`, `savings-soft`, `accent`,
  `primary`, surface/outline tokens, `:focus-visible`) — reused, not replaced.
- No Sanity/agent changes in scope, so `sanity-best-practices` /
  `shape-your-agent` were not needed beyond confirming boundaries stay intact.

## Code inspected
- `components/deal-card.tsx` — current card: fixed-height image, external
  deal link primary, `View product` secondary, `bestPrice` shown whenever the
  caller passes it (even for a single offer), dead bookmark button.
- `app/page.tsx` — home search client: `sortedDeals`, `lowestDealPrice`,
  `bestPrice={deal.price === lowestDealPrice}` (true for a single offer),
  deals grid `md:2 xl:3 gap-md`, products grid `md:2` with filler
  `keyFeatures` list + description, `General` category fallback text,
  Follow as primary button, plain loading text, plain error `<p>`, empty
  state with only a Clear button, non-sticky count/sort/save header.
- `app/deals/DealsGrid.tsx` + `app/merchants/[site]/page.tsx` — reuse
  `DealCard`; their grids get the same responsive treatment.
- `components/ui/{button,select,badge,card,icon}.tsx`, `lib/search/schema.ts`
  (`ProductResult` has no price — lowest known price must be derived from
  matching `DealResult`s; never invented).

## Decisions / assumptions
- Sticky results bar sits below the 72px sticky header
  (`top-[72px]`, `z-30`), surface token background + backdrop blur.
- "Cheapest per query": lowest price in the current result set, only when
  more than one offer exists. Callers gate `bestPrice`; ties at the minimum
  all count as cheapest.
- Product-card lowest price: minimum price among deals linked to that
  product (by `productId` or existing title-match helper); omitted when none.
- Useful category = non-empty and not `General`/`Uncategorized`/`Unknown`/
  `Other`/`Products` (case-insensitive). Filler (`keyFeatures`, description)
  hidden on compact product cards only; data untouched.
- If a deal has no internal product page, the external link becomes the
  primary full-width action; otherwise `View product` is primary and the
  external link is secondary outline.
- Dead bookmark button on `DealCard` (no handler) is removed; Follow becomes
  a small secondary heart button. Analytics callbacks unchanged.
- Plain `<img>` only; no `next/image`/`getImageProps`; no Node-only APIs.

## Files to touch
- `components/deal-card.tsx` — 4:3 `p-3` light image area, merchant chip,
  2-line clamped/reserved title, prominent price + struck original +
  green savings pill, best-price badge, primary `View product` / secondary
  `Google Shopping` | `Visit [merchant]`, stacked full-width <480px,
  pinned actions, 44px targets.
- `app/page.tsx` — sticky count/sort/save bar (44px), skeleton loading,
  clear empty + error-with-retry states, responsive grids (1 / 2 / 3-4 cols,
  20px gap), compact product cards, gated `bestPrice`, derived lowest price.
- `app/deals/DealsGrid.tsx`, `app/merchants/[site]/page.tsx` — same grid
  classes. No `bestPrice` badge on `/deals`: a feed-wide minimum compares
  unrelated items (a cable vs a laptop), so the badge stays search-only.
- `components/ui/button.tsx`, `components/ui/select.tsx` — base min-height
  40px → 44px so sticky-bar (and all) controls meet touch-target size.

## Requirements (from user spec)
1. Deal card as above; no comparison badge for a single offer.
2. Primary/secondary actions + exact external labels; preserve Google host
   check and `target="_blank" rel="noopener noreferrer"`.
3. Grids: 1 col <640px, 2 <1024px, 3–4 above; 20px gaps; equal-height cards,
   actions pinned to bottom. Compact product cards (small image, title,
   useful category, lowest known price, `View product`); hide filler and
   `General`; Follow small secondary with heart icon.
4. Sticky bar with 44px targets; loading skeletons; empty/error states with
   retry where sensible; visible keyboard focus in both themes.

## Security considerations
- No new env vars, tokens, or client-side secrets. External links keep
  `noopener noreferrer`; URLs come only from the validated search response.
- Search/sort/save/follow/PostHog calls unchanged (same endpoints, payloads,
  event names).

## Acceptance criteria
- Prices align across a row; labels not cut off; no horizontal overflow at
  390px / 1280px in light and dark; console clean on a real search attempt.
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run build:vinext`
  all pass.

## Checks to run
- The four npm scripts above (report real output).
- Dev server + browser at 390px and 1280px, light and dark; before/after
  screenshots. Note: local env has no `SERPAPI_KEY`, so a live search may
  return the empty state; card layout is then verified with representative
  data through the same components and reported as such.

## Manual test steps
1. `npm run dev`, open `/?q=wireless+earbuds`, watch skeletons → results.
2. At 390px and 1280px, toggle theme: check price alignment, chip/badge
   legibility, stacked buttons <480px, no sideways scroll.
3. Tab through sort/save/card actions: focus ring visible in both themes.
4. Run a no-match query: empty state offers clear/browse. Force a search
   failure (offline): error state offers Retry.
5. Single-offer result set: no "Best price" badge.

# Implementation Prompt: Product page, analytics polish, and dark mode

## Goal

Three visual improvements, no data or API changes:

1. Rebuild the product page into a trustworthy shopping page: sticky image panel on the left, a "Best price" panel with the honest merchant/Google label on the right, a checklist of key features, and a price comparison table sorted cheapest first.
2. Restyle the analytics page: icon metric cards, primary-colored merchant bars, 24px card padding, and a proper empty state.
3. Add a complete dark theme with a header/mobile theme toggle, system preference default, stored choice, and a pre-paint inline script that prevents a white flash.

Work on branch `design/product-page-dark-mode`, created from latest `main` (`f7300b6`, which already includes the merged design foundation PR #13). Never push `main`. Open a PR against `main`. Do not merge.

## Skills and docs read

- `AGENTS.md` in the repo root (scope, boundaries, checks, report format).
- `node_modules/next/dist/docs/01-app/02-guides/scripts.md` and `.../components/script.md` - root-layout `beforeInteractive` behavior and head injection.
- `node_modules/next/dist/docs/01-app/...` layout/metadata conventions for the root layout.
- No new packages. Only plain `<img>`; no `next/image`, no `getImageProps`. No Node-only APIs in server components.

## Code inspected

- `app/globals.css` - current Tailwind v4 `@theme` tokens (indigo primary, 10px controls, 12px cards, two shadows), global `outline: none` reset.
- `app/layout.tsx` - Inter + Manrope via `next/font/google`, `ClerkProvider`, `PostHogProvider`, Material Symbols link.
- `app/products/[id]/page.tsx` - current single-image column, best-offer panel, loose `OfferList` grid, `resolveDirectMerchantUrl` for the primary offer, not-found `EmptyState`.
- `components/OfferList.tsx` - client grid of `DealCard`s, follow button, PostHog click-out capture.
- `components/deal-card.tsx` - token-based card, `mix-blend-multiply` thumbnails, Google-vs-merchant labels.
- `app/analytics/page.tsx` and `app/analytics/AnalyticsClient.tsx` - owner-only query list, aggregates, `MetricCard`/`PanelCard`/`DataTable`/`ProgressBar`.
- `components/ui/card.tsx`, `button.tsx`, `input.tsx`, `data-table.tsx`, `progress-bar.tsx` - shared surfaces and controls.
- `components/layout/top-nav.tsx`, `mobile-menu.tsx`, `nav-links.tsx`, `footer.tsx`, `header-scroll-shadow.tsx`.
- `app/page.tsx` - hero, chips, result cards, product-result thumbnails.
- `lib/search/schema.ts` and `lib/search/immersive.ts` - offer fields (`directUrl`, `immersiveToken`) and the capped, cached immersive lookup.

## Decisions and assumptions

1. **Dark tokens**: override the existing Tailwind color variables in a `.dark` block placed after `@theme`, so every existing `bg-surface-*`, `text-*`, `border-*` utility follows the theme without touching each component.
   - Background `#0f1420`; surfaces one step lighter (`#151b2a` lowest through `#2d3850` highest); text `#e6e9f2`; muted text `#b9c2d6` / `#a9b3c9`; low-contrast borders `#2c3448`; outline `#8b95ab`.
   - Primary lightened to `#a5b4fc` for contrast on dark surfaces, with dark `on-primary` (`#101530`) so gradient buttons and sign-up CTAs stay readable.
   - Savings `#4ade80` with a dark green soft pill background; amber accent `#fbbf24` with a dark amber soft background. Add a `--color-savings-soft` token for both themes.
   - `color-scheme: dark` inside `.dark` so native controls and scrollbars follow.
2. **Theme switching**: `components/theme-toggle.tsx`, a client component with inline sun and moon SVGs. The icon swap is CSS-only (`dark:hidden` / `hidden dark:inline`) so server and client markup match and there is no hydration mismatch. On click it toggles `.dark` on `<html>`, sets `color-scheme`, and writes `theme` = `light`/`dark` to localStorage.
3. **Pre-paint script**: a tiny inline `<script>` rendered in a `<head>` element in the root layout (static string, wrapped in try/catch). It applies the stored choice, otherwise `prefers-color-scheme`, before first paint. `<html>` gets `suppressHydrationWarning` because the class differs from the server render.
4. **Toggle placement**: desktop header action cluster and the mobile menu panel. Both are at least 40px tall.
5. **Accessibility**: replace the blanket outline removal with `:focus { outline: none }` plus a global `:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px }`, so every interactive element gets a visible ring. Add `min-h-10` (40px) to shared buttons, auth buttons, chips, menu/theme buttons, and the follow control. Verify new pill/badge colors reach 4.5:1 in both themes.
6. **Product page layout**: two columns on `lg` (`minmax(0,420px) 1fr`), image panel sticky under the 72px header, white backdrop in both themes (images keep a light backdrop), title clamped to 2 lines on mobile and 28-32px on desktop.
7. **Best price panel**: use the cheapest offer (`offers[0]`, the list is already sorted by price), not the highlighted offer, so "Best price" is always honest. Keep the existing labels: `View at <merchant>` only when a real merchant URL resolves, otherwise `View on Google Shopping`.
8. **Comparison table**: real `<table>` on `md+` (Store, Price, Savings, action); on mobile each row becomes a stacked card via responsive table classes. Sorted by price ascending. The lowest row gets the amber "Lowest" badge. The offer selected by `?offer=` is highlighted with a primary-tinted row/ring. A new client `OfferTable` keeps the existing `deal_click_out` PostHog capture.
9. **No extra network calls**: only the cheapest offer keeps the existing `resolveDirectMerchantUrl` lookup. Table rows use `offer.directUrl ?? offer.url` and reuse the same Google-host detection as `DealCard` to pick the label, so honesty is preserved without hitting SerpAPI per row.
10. **Follow**: extract the existing follow POST logic into `ProductFollow` and keep it on the product page. Delete `components/OfferList.tsx` only after confirming it has no other usage.
11. **Analytics data stays identical**: same owner gate (`isOwner`, query list hidden for non-owners), same aggregates, no new counters. Add two metric cards from already-passed props (`recentDealCount`, `topMerchants.length`); do not compute or fabricate anything new. Panel padding becomes 24px (`p-lg`); `PanelCard`/`MetricCard` are only used by analytics.
12. **Empty state**: inline SVG illustration plus one line of existing copy, no fake data.
13. **Clerk**: leave widgets untouched; no new package, no custom theme.
14. **Images**: keep plain `<img>`. Any thumbnail that uses `mix-blend-multiply` gets a white inner backdrop so dark mode does not turn product images black (deal cards, product results, product page).
15. **Analytics as owner locally is not possible**: there is no owner Clerk session in this environment and no `ANALYTICS_OWNER_USER_ID` in `.env.local`. Screenshot the signed-out aggregate view and say so; owner-only logic is unchanged and covered by reading the code.

## Files expected to change

- `app/globals.css` - `.dark` token overrides, `color-scheme`, `--color-savings-soft`, focus-visible rule.
- `app/layout.tsx` - head theme script, `suppressHydrationWarning`.
- `components/theme-toggle.tsx` (new).
- `components/layout/top-nav.tsx`, `components/layout/mobile-menu.tsx` - toggle + 40px controls.
- `components/ui/button.tsx`, `input.tsx` - 40px minimum and focus ring consistency.
- `components/ui/card.tsx` - icon metric card, 24px padding, token shadows.
- `components/ui/data-table.tsx`, `progress-bar.tsx` - polish only.
- `app/analytics/AnalyticsClient.tsx`, `app/analytics/page.tsx` - restyle, empty state.
- `app/products/[id]/page.tsx` - new two-column layout, best price panel, checklist, table.
- `components/OfferTable.tsx`, `components/ProductFollow.tsx` (new).
- `components/OfferList.tsx` (delete if unused).
- `components/deal-card.tsx`, `app/page.tsx` - light image backdrops and small dark-mode fixes.

## Requirements

### Product page

- Two columns on desktop; single column on mobile. Sticky image panel with white background and 12px radius.
- Category chip, title (max 2 lines mobile, 28-32px desktop), key features as a checklist with check icons.
- Best price panel: big price, struck original price, green savings pill, honest CTA label, merchant name.
- Price comparison table: merchant, price, savings, button; lowest marked with amber "Lowest"; selected offer highlighted; mobile rows become stacked cards.
- Keep the not-found state and the 7-day copy. Keep the "Last seen for query" line.
- Keep the existing follow behavior (signed-in only).

### Analytics

- Metric cards with icon, large number, muted label; existing numbers only.
- Merchants as horizontal primary-colored bars with names and counts.
- 24px card padding.
- Empty state with an inline SVG and one line.
- Owner-only query table unchanged in visibility and content.

### Dark mode

- `.dark` tokens as above; every card, chip, input, table, skeleton, footer, and page background readable.
- Header and mobile menu toggles; system default; localStorage persistence; pre-paint script; no white flash.
- Product images keep a light backdrop.
- Clerk widgets left as-is.

### Accessibility

- Visible focus ring on every interactive element.
- At least 4.5:1 text contrast in both themes, labels never below 12px.
- Buttons at least 40px tall.
- Keyboard: tab through header, toggle, search, product table, analytics links.

## Security and boundaries

- No changes to the search API, storage, auth, link resolution, or analytics permissions.
- Server components stay Workers-safe: no `fs`, `path`, `Buffer`, no Node-only APIs.
- The inline theme script is a static constant with no interpolated input.
- localStorage holds only the theme name.
- Every outbound link keeps the exact stored URL and `rel="noopener noreferrer"`; no URL rewriting.
- No secrets, no new environment variables, no client-side tokens.

## Acceptance criteria

- Product page matches the described layout at 1280px and stacks cleanly at 390px, with the table usable at both widths.
- The lowest-price row/badge matches the cheapest offer; the selected offer is visibly highlighted.
- CTA labels stay honest (merchant vs Google Shopping) and open the same URLs as before.
- Analytics keeps the same data and owner gating; visual polish only.
- Dark mode applies before first paint on a fresh profile with dark system preference, persists across reload, and switches back from the header and mobile menu.
- No horizontal overflow at 1280px or 390px on home, product, analytics.
- No new console errors in either theme.
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run build:vinext` all pass.

## Checks to run

1. `npm run typecheck`
2. `npm run lint` (expect the 4 pre-existing warnings, 0 errors)
3. `npm run build`
4. `npm run build:vinext`
5. Headless Chrome screenshots at 1280px and 390px, light and dark: `/`, a seeded `/products/<id>?offer=<dealId>`, `/analytics`.
   - Measure `scrollWidth` vs `clientWidth` for overflow.
   - Collect console errors and failed requests.
   - Toggle theme from the header and mobile menu; reload to confirm persistence.
   - Fresh profile + emulated `prefers-color-scheme: dark` to confirm the default and no light flash.
6. Keyboard pass: Tab through header, toggle, search field, product table actions.

## Manual test steps for the user

1. `npm run dev`, open `/`, toggle the sun/moon in the header; the whole page switches and the choice survives a reload.
2. In Chrome devtools Rendering, set `prefers-color-scheme: dark` with localStorage `theme` cleared; reload; the page loads dark with no white flash.
3. Run a search, open a product; check the sticky image panel, the best price panel, the checklist, and the table (cheapest row has the amber "Lowest" badge). Narrow to 390px; rows become stacked cards.
4. Open a product with `?offer=<id>`; that row is highlighted.
5. Open `/analytics`; cards, bars, and the empty state render in both themes. Query details remain hidden when not signed in as the owner.
6. Tab through the page and confirm a visible focus ring on every control; check buttons are at least 40px tall.

## Out of scope

- Any change to search behavior, prompts, providers, storage, auth, or analytics permissions.
- Clerk appearance overrides or extra packages.
- New fonts, icons, or images.
- Merging the PR.

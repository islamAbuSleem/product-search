import Link from "next/link"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {EmptyState} from "@/components/EmptyState"
import {OfferTable, type OfferRow} from "@/components/OfferTable"
import {ProductFollow} from "@/components/ProductFollow"
import {Icon} from "@/components/ui/icon"
import {titlesMatch} from "@/lib/search/dedupe"
import {resolveDirectMerchantUrl} from "@/lib/search/immersive"
import {getStoredDeal, getStoredDeals, getStoredProduct} from "@/lib/search/storage"

export const dynamic = "force-dynamic"

type PageProps = {
  params: Promise<{id: string}>
  searchParams: Promise<{offer?: string}>
}

function formatPrice(value: number): string {
  return `$${value.toFixed(2)}`
}

export default async function ProductPage({params, searchParams}: PageProps) {
  const {id} = await params
  const {offer: offerParam} = await searchParams
  const stored = await getStoredProduct(id, {retryOnMiss: true})

  if (!stored) {
    return (
      <>
        <TopNav />
        <PageShell className="space-y-xl">
          <EmptyState
            title="This result expired or was not found. Run the search again."
            description="Search results are kept for 7 days."
            actionLabel="Go to search"
            actionHref="/"
            iconName="search"
          />
        </PageShell>
        <Footer />
      </>
    )
  }

  const {product, query, offerIds} = stored
  const listedOffers = await getStoredDeals(offerIds)
  const highlightedStored = offerParam ? await getStoredDeal(offerParam) : null
  const highlighted =
    highlightedStored &&
    (highlightedStored.productId === id || titlesMatch(highlightedStored.deal.title, product.title))
      ? highlightedStored.deal
      : null

  const offers = [...listedOffers]
  if (highlighted && !offers.some((offer) => offer.id === highlighted.id)) offers.push(highlighted)
  offers.sort((a, b) => a.price - b.price)

  // Only the cheapest offer gets the (capped, cached) merchant URL lookup.
  const best = offers[0]
  const bestDirectUrl = best ? await resolveDirectMerchantUrl(best) : undefined
  const bestHref = bestDirectUrl ?? best?.url
  const bestLabel = bestDirectUrl
    ? `View at ${best?.merchant}`
    : "View on Google Shopping"

  const rows: OfferRow[] = offers.map((offer, index) => ({
    id: offer.id,
    merchant: offer.merchant,
    price: formatPrice(offer.price),
    originalPrice:
      offer.originalPrice && offer.originalPrice > offer.price
        ? formatPrice(offer.originalPrice)
        : undefined,
    savings:
      offer.discountAmount ??
      (offer.originalPrice && offer.originalPrice > offer.price
        ? `Save ${formatPrice(offer.originalPrice - offer.price)}`
        : undefined),
    href: index === 0 ? (bestDirectUrl ?? offer.url) : (offer.directUrl ?? offer.url),
    isLowest: index === 0,
    isSelected: offer.id === highlighted?.id,
  }))

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <nav className="text-label-md text-secondary mb-md">
            <Link href="/" className="hover:text-primary">
              Search
            </Link>{" "}
            <span className="mx-1">/</span>
            <span className="text-on-surface">{product.category}</span> <span className="mx-1">/</span>
            <span className="text-on-surface">{product.title}</span>
          </nav>

          <div className="grid grid-cols-1 items-start gap-xl lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
            <div className="lg:sticky lg:top-[96px]">
              <div className="aspect-square overflow-hidden rounded-lg border border-outline-variant bg-white p-sm shadow-card sm:p-md">
                {product.thumbnail ? (
                  <img
                    src={product.thumbnail}
                    alt={product.title}
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Icon name="image" size={64} className="text-outline" />
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0">
              <div className="mb-sm flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 text-label-md text-primary">
                  {product.category}
                </span>
                <ProductFollow productId={id} />
              </div>

              <h1 className="font-heading text-[28px] font-extrabold leading-[1.15] tracking-tight text-on-surface line-clamp-2 md:text-[32px] md:line-clamp-none">
                {product.title}
              </h1>

              {product.description ? (
                <p className="mt-sm text-body-lg text-on-surface-variant">{product.description}</p>
              ) : null}

              {best && bestHref ? (
                <section
                  aria-labelledby="best-price-heading"
                  className="mt-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-lg shadow-raised"
                >
                  <div className="mb-sm flex flex-wrap items-center justify-between gap-2">
                    <p
                      id="best-price-heading"
                      className="inline-flex items-center gap-1.5 text-label-md text-secondary"
                    >
                      <Icon name="sell" size={16} className="text-savings" />
                      Best price
                    </p>
                    {rows[0]?.savings ? (
                      <span className="inline-flex items-center rounded-full bg-savings-soft px-2.5 py-1 text-label-sm font-semibold text-savings">
                        {rows[0].savings}
                      </span>
                    ) : null}
                  </div>

                  <div className="mb-md flex flex-wrap items-end gap-3">
                    <span className="font-heading text-[32px] font-extrabold leading-none tracking-tight text-on-surface sm:text-[40px]">
                      {formatPrice(best.price)}
                    </span>
                    {best.originalPrice && best.originalPrice > best.price ? (
                      <span className="mb-1 text-body-md text-outline line-through">
                        {formatPrice(best.originalPrice)}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col justify-between gap-md sm:flex-row sm:items-center">
                    <p className="inline-flex items-center gap-1.5 text-body-md text-on-surface-variant">
                      <Icon name="storefront" size={16} className="text-secondary" />
                      {best.merchant}
                    </p>
                    <a
                      href={bestHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-primary-gradient px-5 py-2.5 text-label-md font-semibold text-on-primary shadow-card transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      {bestLabel}
                      <Icon name="open_in_new" size={18} />
                    </a>
                  </div>

                  {best.description && best.description !== product.description ? (
                    <p className="mt-md text-body-md text-on-surface-variant">{best.description}</p>
                  ) : null}
                </section>
              ) : (
                <p className="mt-lg text-body-md text-on-surface-variant">
                  No live offer is stored for this product yet.
                </p>
              )}

              {product.keyFeatures.length > 0 ? (
                <section className="mt-lg">
                  <h2 className="mb-sm text-title-md text-on-surface">Key features</h2>
                  <ul className="grid gap-2">
                    {product.keyFeatures.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-body-md text-on-surface-variant"
                      >
                        <Icon
                          name="check_circle"
                          size={18}
                          fill
                          className="mt-0.5 shrink-0 text-savings"
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <p className="mt-lg text-label-md text-secondary">Last seen for query: {query}</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="offers-heading">
          <div className="mb-md flex flex-wrap items-center justify-between gap-sm">
            <h2 id="offers-heading" className="text-title-lg text-on-surface">
              Compare prices ({offers.length})
            </h2>
            {highlighted ? (
              <span className="inline-flex items-center gap-1 text-label-md text-primary">
                <Icon name="visibility" size={14} />
                Highlighting selected offer
              </span>
            ) : null}
          </div>
          {rows.length > 0 ? (
            <OfferTable productId={id} rows={rows} />
          ) : (
            <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-lg text-center text-body-md text-on-surface-variant">
              No offers yet for this product.
            </div>
          )}
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

import Link from "next/link"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {EmptyState} from "@/components/EmptyState"
import {OfferList} from "@/components/OfferList"
import {Icon} from "@/components/ui/icon"
import {normalizeTitle} from "@/lib/search/dedupe"
import {getStoredDeal, getStoredDeals, getStoredProduct} from "@/lib/search/storage"

export const dynamic = "force-dynamic"

type PageProps = {
  params: Promise<{id: string}>
  searchParams: Promise<{offer?: string}>
}

function formatPrice(value: number): string {
  return `$${value.toFixed(2)}`
}

function titlesMatch(a: string, b: string): boolean {
  const first = normalizeTitle(a)
  const second = normalizeTitle(b)
  if (first === second) return true
  if (first.length < 6 || second.length < 6) return false
  return first.includes(second) || second.includes(first)
}

export default async function ProductPage({params, searchParams}: PageProps) {
  const {id} = await params
  const {offer: offerParam} = await searchParams
  const stored = await getStoredProduct(id)

  if (!stored) {
    return (
      <>
        <TopNav />
        <PageShell className="space-y-xl">
          <EmptyState
            title="Product not yet discovered"
            description="Run a search on the home page to populate the catalog."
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

  const primary = highlighted ?? offers[0]

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <nav className="text-label-md text-secondary mb-md">
            <Link href="/" className="hover:text-primary">Search</Link> <span className="mx-1">/</span>
            <span className="text-on-surface">{product.category}</span> <span className="mx-1">/</span>
            <span className="text-on-surface">{product.title}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-xl">
            <div className="lg:col-span-1">
              <div className="bg-surface-container-low rounded-lg aspect-square flex items-center justify-center overflow-hidden">
                {product.thumbnail ? (
                  <img src={product.thumbnail} alt={product.title} className="max-h-full max-w-full object-contain mix-blend-multiply" />
                ) : (
                  <Icon name="image" size={64} className="text-outline" />
                )}
              </div>
            </div>

            <div className="lg:col-span-2">
              <p className="text-label-md text-secondary mb-1">{product.category}</p>
              <h1 className="text-headline-lg text-on-surface mb-md">{product.title}</h1>
              {product.keyFeatures.length > 0 ? (
                <ul className="list-disc list-inside text-body-md text-on-surface-variant mb-md">
                  {product.keyFeatures.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              ) : null}
              {product.description ? (
                <p className="text-body-lg text-on-surface-variant mb-md">{product.description}</p>
              ) : null}

              {primary ? (
                <div className="bg-surface-container-low border border-outline-variant rounded-lg p-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                    <div>
                      <p className="text-label-md text-secondary inline-flex items-center gap-1.5 mb-1">
                        <Icon name="storefront" size={14} />
                        {primary.merchant}
                      </p>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-headline-md text-primary">{formatPrice(primary.price)}</span>
                        {primary.originalPrice ? (
                          <span className="text-label-md text-outline line-through">{formatPrice(primary.originalPrice)}</span>
                        ) : null}
                        {primary.discountAmount ? (
                          <span className="text-label-sm font-bold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                            {primary.discountAmount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <a
                      href={primary.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-primary text-on-primary font-title-md text-title-md px-md py-2.5 rounded-lg hover:bg-primary/90 transition-all shadow-sm active:scale-[0.98]"
                    >
                      View at {primary.merchant}
                      <Icon name="open_in_new" size={18} />
                    </a>
                  </div>
                  {primary.description && primary.description !== product.description ? (
                    <p className="text-body-md text-on-surface-variant mt-2">{primary.description}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-body-md text-on-surface-variant">No live offer is stored for this product yet.</p>
              )}

              <p className="text-label-sm text-secondary mt-md">Last seen for query: {query}</p>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-md">
            <h2 className="text-title-lg text-on-surface">Offers ({offers.length})</h2>
            {highlighted ? (
              <span className="text-label-md text-primary inline-flex items-center gap-1">
                <Icon name="visibility" size={14} />
                Highlighting selected offer
              </span>
            ) : null}
          </div>
          <OfferList productId={id} offers={offers} highlightOfferId={highlighted?.id} />
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

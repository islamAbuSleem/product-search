import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {EmptyState} from "@/components/EmptyState"
import {OfferList} from "@/components/OfferList"
import {getProduct} from "@/lib/search/recentCache"
import {Icon} from "@/components/ui/icon"
import Link from "next/link"

export const dynamic = "force-dynamic"

type PageProps = {
  params: Promise<{id: string}>
  searchParams: Promise<{offer?: string}>
}

export default async function ProductPage({params, searchParams}: PageProps) {
  const {id} = await params
  const {offer: highlightOfferId} = await searchParams
  const product = getProduct(id)
  if (!product) {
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

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <nav className="text-label-md text-secondary mb-md">
            <Link href="/" className="hover:text-primary">Search</Link> <span className="mx-1">/</span>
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
              <p className="text-body-lg text-on-surface-variant mb-md">{product.description}</p>
              <p className="text-label-sm text-secondary">Last seen for query: {product.query}</p>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-md">
            <h2 className="text-title-lg text-on-surface">Offers ({product.offers.length})</h2>
            {highlightOfferId ? (
              <span className="text-label-md text-primary inline-flex items-center gap-1">
                <Icon name="visibility" size={14} />
                Highlighting selected offer
              </span>
            ) : null}
          </div>
          <OfferList productId={id} offers={product.offers} highlightOfferId={highlightOfferId} />
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

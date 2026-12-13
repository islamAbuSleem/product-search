import {notFound} from "next/navigation"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {EmptyState} from "@/components/EmptyState"
import {DealCard} from "@/components/deal-card"
import {Icon} from "@/components/ui/icon"
import {getMerchant} from "@/lib/search/merchants"
import {listRecentDealsByMerchant} from "@/lib/search/storage"

export const dynamic = "force-dynamic"

type PageProps = {params: Promise<{site: string}>}

export default async function MerchantPage({params}: PageProps) {
  const {site} = await params
  const merchant = getMerchant(site)
  if (!merchant) notFound()

  const deals = (await listRecentDealsByMerchant(merchant.key)).slice(0, 12)

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <p className="text-label-md text-secondary mb-1">Merchant</p>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-md mb-md">
            <h1 className="text-headline-lg text-on-surface">{merchant.name}</h1>
            <a
              href={merchant.baseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-label-md text-primary hover:underline inline-flex items-center gap-1"
            >
              {merchant.baseUrl} <Icon name="open_in_new" size={14} />
            </a>
          </div>
          <p className="text-body-lg text-on-surface-variant max-w-3xl mb-md">{merchant.description}</p>
          <div className="flex flex-wrap gap-sm">
            {merchant.categories.map((c) => (
              <span
                key={c}
                className="px-3 py-1 rounded-full bg-surface-container-low text-label-md text-on-surface border border-outline-variant"
              >
                {c}
              </span>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-title-lg text-on-surface mb-md">Recent deals ({deals.length})</h2>
          {deals.length === 0 ? (
            <EmptyState
              title={`No recent ${merchant.name} deals`}
              description="Run a search scoped to this merchant from the home page."
              actionLabel="Go to search"
              actionHref="/"
              iconName="storefront"
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {deals.map((deal) => (
                <DealCard
                  key={deal.id}
                  merchant={deal.merchant}
                  title={deal.title}
                  imageUrl={deal.thumbnail}
                  price={`$${deal.price.toFixed(2)}`}
                  originalPrice={deal.originalPrice ? `$${deal.originalPrice.toFixed(2)}` : undefined}
                  dropLabel={deal.discountAmount}
                  dealUrl={deal.url}
                  productHref={deal.productId ? `/products/${deal.productId}?offer=${encodeURIComponent(deal.id)}` : undefined}
                />
              ))}
            </div>
          )}
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

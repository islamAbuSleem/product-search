import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {EmptyState} from "@/components/EmptyState"
import {DealsGrid} from "./DealsGrid"
import {listRecentDeals} from "@/lib/search/storage"

export const dynamic = "force-dynamic"

export default async function DealsPage() {
  const deals = await listRecentDeals()
  const stores = new Set(deals.map((d) => d.merchant)).size

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <p className="text-label-md text-secondary mb-1">
            {deals.length > 0 ? `Found ${deals.length} deals across ${stores} stores` : "Discover deals"}
          </p>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-md mb-lg">
            <h1 className="text-headline-lg text-on-surface">Latest deals</h1>
          </div>

          {deals.length === 0 ? (
            <EmptyState
              title="No deals yet"
              description="Run a search on the home page to populate this list with offers across supported merchants."
              actionLabel="Go to search"
              actionHref="/"
              iconName="search"
            />
          ) : (
            <DealsGrid deals={deals} />
          )}
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

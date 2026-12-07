import {auth} from "@clerk/nextjs/server"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {getSearchActivity, listRecentDeals} from "@/lib/search/storage"
import {AnalyticsClient} from "./AnalyticsClient"

export const dynamic = "force-dynamic"

export default async function AnalyticsPage() {
  const {userId} = await auth()
  const ownerId = process.env.ANALYTICS_OWNER_USER_ID
  const isOwner = Boolean(ownerId) && userId === ownerId

  const [{totalSearches, topQueries}, recentDeals] = await Promise.all([
    getSearchActivity(),
    listRecentDeals(),
  ])

  const merchantCounts = new Map<string, {name: string; count: number}>()
  for (const deal of recentDeals) {
    const name = deal.merchant.trim()
    if (!name) continue
    const key = name.toLowerCase()
    const current = merchantCounts.get(key)
    if (current) current.count += 1
    else merchantCounts.set(key, {name, count: 1})
  }
  const topMerchants = [...merchantCounts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8)

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <p className="text-label-md text-secondary mb-1">Engagement</p>
          <div className="mb-lg">
            <h1 className="text-headline-lg text-on-surface">Product analytics</h1>
            <p className="text-body-md text-on-surface-variant mt-2 w-full">
              Search activity recorded by this app since the counter started. It resets after 7 days with no
              searches. Merchant counts come from recently stored deals. Counts are best effort.
            </p>
          </div>
          <AnalyticsClient
            totalSearches={totalSearches}
            trackedQueries={topQueries.length}
            topQueries={isOwner ? topQueries : []}
            topMerchants={topMerchants}
            recentDealCount={recentDeals.length}
            isOwner={isOwner}
          />
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

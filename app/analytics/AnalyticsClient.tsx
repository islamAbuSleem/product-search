"use client"

import {useEffect} from "react"
import {usePostHog} from "posthog-js/react"
import {MetricCard, PanelCard} from "@/components/ui/card"
import {DataTable} from "@/components/ui/data-table"
import {ProgressBar} from "@/components/ui/progress-bar"

type QueryCount = {query: string; count: number}
type MerchantCount = {name: string; count: number}

type AnalyticsClientProps = {
  totalSearches: number
  trackedQueries: number
  topQueries: QueryCount[]
  topMerchants: MerchantCount[]
  recentDealCount: number
  isOwner: boolean
}

const queryColumns = [
  {key: "query", label: "Query"},
  {key: "searches", label: "Searches", align: "right" as const, accent: true},
] as const

export function AnalyticsClient({
  totalSearches,
  trackedQueries,
  topQueries,
  topMerchants,
  recentDealCount,
  isOwner,
}: AnalyticsClientProps) {
  const posthog = usePostHog()

  useEffect(() => {
    posthog?.capture("analytics_viewed")
  }, [posthog])

  const hasData = totalSearches > 0 || topQueries.length > 0 || topMerchants.length > 0

  if (!hasData) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-xl text-center">
        <p className="text-body-lg text-on-surface">
          No searches recorded yet. Run a search to see activity here.
        </p>
      </div>
    )
  }

  const maxMerchant = Math.max(...topMerchants.map((merchant) => merchant.count), 1)

  return (
    <div className="space-y-xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
        <MetricCard label="Total searches" value={String(totalSearches)} />
        <MetricCard label="Tracked queries" value={String(trackedQueries)} caption="Top 20 kept" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-md">
        <PanelCard title="Most searched queries">
          {isOwner ? (
            topQueries.length > 0 ? (
              <DataTable
                columns={queryColumns}
                rows={topQueries.map((entry) => ({
                  query: entry.query,
                  searches: String(entry.count),
                }))}
              />
            ) : (
              <p className="text-body-md text-on-surface-variant">No queries recorded yet.</p>
            )
          ) : (
            <p className="text-body-md text-on-surface-variant">
              Search query details are private to the site owner.
            </p>
          )}
          <p className="text-label-sm text-secondary mt-md">
            Best effort, since the counter started. It resets after 7 days with no searches. Up to 20 queries
            are kept.
          </p>
        </PanelCard>

        <PanelCard title="Top merchants">
          {topMerchants.length > 0 ? (
            <>
              <ul className="space-y-md">
                {topMerchants.map((merchant) => (
                  <li key={merchant.name}>
                    <div className="flex items-center justify-between mb-xs gap-sm">
                      <span className="text-body-md text-on-surface truncate">{merchant.name}</span>
                      <span className="text-label-md text-secondary shrink-0">
                        {merchant.count} {merchant.count === 1 ? "deal" : "deals"}
                      </span>
                    </div>
                    <ProgressBar value={merchant.count} max={maxMerchant} />
                  </li>
                ))}
              </ul>
              <p className="text-label-sm text-secondary mt-md">
                From {recentDealCount} recently stored {recentDealCount === 1 ? "deal" : "deals"}.
              </p>
            </>
          ) : (
            <p className="text-body-md text-on-surface-variant">No merchant activity yet.</p>
          )}
        </PanelCard>
      </div>
    </div>
  )
}

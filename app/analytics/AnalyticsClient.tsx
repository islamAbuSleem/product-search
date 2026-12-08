"use client"

import {useEffect} from "react"
import {usePostHog} from "posthog-js/react"
import {MetricCard, PanelCard} from "@/components/ui/card"
import {DataTable} from "@/components/ui/data-table"
import {Icon} from "@/components/ui/icon"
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

function EmptyAnalytics() {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-xl text-center shadow-card">
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="mx-auto mb-md h-16 w-16 text-primary"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="28" cy="28" r="14" />
        <path d="m39 39 11 11" />
        <path d="M21 32v-4M28 32v-9M35 32v-6" />
      </svg>
      <p className="text-body-md text-on-surface-variant">
        No searches recorded yet. Run a search to see activity here.
      </p>
    </div>
  )
}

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
    return <EmptyAnalytics />
  }

  const maxMerchant = Math.max(...topMerchants.map((merchant) => merchant.count), 1)

  return (
    <div className="space-y-lg">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
        <MetricCard icon="search" label="Total searches" value={String(totalSearches)} />
        <MetricCard
          icon="tag"
          label="Tracked queries"
          value={String(trackedQueries)}
          caption="Top 20 kept"
        />
        <MetricCard icon="storefront" label="Merchants" value={String(topMerchants.length)} />
        <MetricCard
          icon="receipt_long"
          label="Deals stored"
          value={String(recentDealCount)}
          caption="Last 7 days"
        />
      </div>

      <div className="grid grid-cols-1 items-start lg:grid-cols-2 gap-md">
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
            <div className="flex items-start gap-sm text-body-md text-on-surface-variant">
              <Icon name="lock" size={18} className="text-secondary shrink-0" />
              <p>Search query details are private to the site owner.</p>
            </div>
          )}
          <p className="text-label-md text-secondary mt-md">
            Best effort, since the counter started. It resets after 7 days with no searches. Up to 20
            queries are kept.
          </p>
        </PanelCard>

        <PanelCard title="Top merchants">
          {topMerchants.length > 0 ? (
            <>
              <ul className="space-y-md">
                {topMerchants.map((merchant) => (
                  <li key={merchant.name} className="min-w-0">
                    <div className="mb-1.5 flex items-center justify-between gap-sm">
                      <span className="truncate text-body-md text-on-surface">{merchant.name}</span>
                      <span className="shrink-0 text-label-md text-secondary">
                        {merchant.count} {merchant.count === 1 ? "deal" : "deals"}
                      </span>
                    </div>
                    <ProgressBar
                      value={merchant.count}
                      max={maxMerchant}
                      label={`${merchant.name}: ${merchant.count} ${merchant.count === 1 ? "deal" : "deals"}`}
                    />
                  </li>
                ))}
              </ul>
              <p className="mt-md text-label-md text-secondary">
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

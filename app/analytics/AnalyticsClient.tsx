"use client"

import {useEffect} from "react"
import {usePostHog} from "posthog-js/react"
import {MetricCard, PanelCard} from "@/components/ui/card"
import {Sparkline} from "@/components/ui/sparkline"
import {DataTable} from "@/components/ui/data-table"
import {ProgressBar} from "@/components/ui/progress-bar"
import {Badge} from "@/components/ui/badge"

type MetricRow = {label: string; value: string; trend: "up" | "down" | "flat"}

const METRICS: MetricRow[] = [
  {label: "Searches (24h)", value: "—", trend: "up"},
  {label: "Deal click-outs (24h)", value: "—", trend: "up"},
  {label: "Products followed (24h)", value: "—", trend: "flat"},
  {label: "Avg time to first result", value: "—", trend: "down"},
]

const QUERIES = [
  {query: "noise cancelling headphones", searches: "—", ctr: "—"},
  {query: "macbook air m2", searches: "—", ctr: "—"},
  {query: "playstation 5 console", searches: "—", ctr: "—"},
  {query: "iphone 15 pro", searches: "—", ctr: "—"},
]

const TRENDS: Record<string, number[]> = {
  "noise cancelling headphones": [12, 18, 24, 30, 28, 36, 42],
  "macbook air m2": [8, 10, 12, 16, 18, 22, 24],
  "playstation 5 console": [20, 22, 18, 16, 14, 12, 10],
  "iphone 15 pro": [6, 8, 10, 12, 18, 20, 22],
}

const RETAILERS = [
  {name: "Amazon", share: 42},
  {name: "eBay", share: 28},
  {name: "Walmart", share: 18},
  {name: "Other", share: 12},
]

const columns = [
  {key: "query", label: "Query"},
  {key: "searches", label: "Searches", align: "right" as const},
  {key: "ctr", label: "CTR", align: "right" as const, accent: true},
  {key: "spark", label: "Trend (7d)", align: "right" as const},
] as const

export function AnalyticsClient() {
  const posthog = usePostHog()

  useEffect(() => {
    posthog?.capture("analytics_viewed")
  }, [posthog])

  return (
    <div className="space-y-xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
        {METRICS.map((m) => (
          <MetricCard key={m.label} label={m.label} value={m.value} delta={{text: "live", trend: m.trend}} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-md">
        <PanelCard className="lg:col-span-2" title="Searches over time" actions={<Badge variant="active" label="Live" />}>
          <div className="h-48 flex items-end gap-2">
            {[42, 38, 55, 61, 48, 70, 82, 76, 90, 85, 96, 110].map((v, i) => (
              <div key={i} className="flex-1 bg-primary/80 rounded-sm" style={{height: `${(v / 110) * 100}%`}} />
            ))}
          </div>
          <div className="flex justify-between mt-sm text-label-sm text-secondary">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>Now</span>
          </div>
        </PanelCard>

        <PanelCard title="Retailer mix">
          <ul className="space-y-md">
            {RETAILERS.map((r) => (
              <li key={r.name}>
                <div className="flex items-center justify-between mb-xs">
                  <span className="text-body-md text-on-surface">{r.name}</span>
                  <span className="text-label-md text-secondary">{r.share}%</span>
                </div>
                <ProgressBar value={r.share} />
              </li>
            ))}
          </ul>
        </PanelCard>
      </div>

      <PanelCard title="Top queries">
        <DataTable
          columns={columns}
          rows={QUERIES.map((q) => ({
            query: q.query,
            searches: q.searches,
            ctr: q.ctr,
            spark: <Sparkline points={TRENDS[q.query] ?? []} width={120} height={28} />,
          }))}
        />
        <p className="text-label-sm text-secondary mt-md">
          Configure <code className="font-mono">NEXT_PUBLIC_POSTHOG_KEY</code> in <code className="font-mono">.env.local</code> to surface live numbers here.
        </p>
      </PanelCard>
    </div>
  )
}

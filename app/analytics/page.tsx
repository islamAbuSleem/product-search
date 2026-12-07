import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {AnalyticsClient} from "./AnalyticsClient"

export default function AnalyticsPage() {
  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <p className="text-label-md text-secondary mb-1">Engagement</p>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-md mb-lg">
            <h1 className="text-headline-lg text-on-surface">Product analytics</h1>
            <p className="text-body-md text-on-surface-variant max-w-xl">
              Live engagement metrics, search trends, and retailer mix. Numbers fill in once PostHog is configured.
            </p>
          </div>
          <AnalyticsClient />
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

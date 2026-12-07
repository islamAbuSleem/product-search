import type { Metadata } from "next"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"

export const metadata: Metadata = {
  title: "Terms - Product Mining",
  description: "How Product Mining is meant to be used.",
}

export default function TermsPage() {
  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <article className="max-w-3xl space-y-md">
          <h1 className="text-headline-lg text-on-surface">Terms</h1>
          <p className="text-body-lg text-on-surface-variant">
            Product Mining is a portfolio project, provided as-is without warranties. It is meant for personal,
            non-commercial use.
          </p>
          <ul className="list-disc list-inside space-y-2 text-body-md text-on-surface-variant">
            <li>Prices, availability and merchant links come from third parties and can change or be wrong.</li>
            <li>Always confirm the price on the merchant&apos;s page before buying.</li>
            <li>Do not abuse the search API or attempt to disrupt the service.</li>
            <li>Saved searches and followed products are tied to your Clerk account.</li>
          </ul>
          <p className="text-body-md text-on-surface-variant">
            That is the whole agreement for this project. If you do not agree with it, do not use the app.
          </p>
        </article>
      </PageShell>
      <Footer />
    </>
  )
}

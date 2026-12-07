import type { Metadata } from "next"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"

export const metadata: Metadata = {
  title: "Privacy - Product Mining",
  description: "What Product Mining does with data.",
}

export default function PrivacyPage() {
  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <article className="max-w-3xl space-y-md">
          <h1 className="text-headline-lg text-on-surface">Privacy</h1>
          <p className="text-body-lg text-on-surface-variant">
            Product Mining is a portfolio project. This page describes what the app actually does with data. It is
            not a legal document.
          </p>
          <ul className="list-disc list-inside space-y-2 text-body-md text-on-surface-variant">
            <li>Prices and product details come from Google Shopping via SerpAPI.</li>
            <li>
              Search results and search activity are stored in Cloudflare KV for 7 days. Raw queries are visible
              only to the site owner.
            </li>
            <li>Clerk handles sign-in and account sessions.</li>
            <li>PostHog records product analytics events.</li>
            <li>Saved searches and followed products are stored in the app&apos;s Sanity dataset under your Clerk user id.</li>
          </ul>
          <p className="text-body-md text-on-surface-variant">
            That is the whole data story for this project. Nothing is sold or shared beyond the services listed above.
          </p>
        </article>
      </PageShell>
      <Footer />
    </>
  )
}

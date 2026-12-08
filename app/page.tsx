"use client"

import {useEffect, useRef, useState, Suspense} from "react"
import {SignInButton, useUser} from "@clerk/nextjs"
import {useSearchParams, useRouter} from "next/navigation"
import ReactMarkdown from "react-markdown"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {DealCard} from "@/components/deal-card"
import {HowItWorks} from "@/components/how-it-works"
import {Button} from "@/components/ui/button"
import {Input} from "@/components/ui/input"
import {Icon} from "@/components/ui/icon"
import {Select} from "@/components/ui/select"
import {normalizeTitle} from "@/lib/search/dedupe"
import type {DealResult, ProductResult} from "@/lib/search/schema"

function findProductMatch(dealTitle: string, products: ProductResult[]): ProductResult | undefined {
  const title = normalizeTitle(dealTitle)
  const exact = products.find((product) => normalizeTitle(product.title) === title)
  if (exact) return exact
  return products.find((product) => {
    const candidate = normalizeTitle(product.title)
    return candidate.length >= 6 && (title.includes(candidate) || candidate.includes(title))
  })
}

function descriptionAddsValue(product: ProductResult): boolean {
  const description = normalizeTitle(product.description)
  if (!description) return false
  if (description === normalizeTitle(product.title)) return false
  return !product.keyFeatures.some((feature) => {
    const key = normalizeTitle(feature)
    return key.length > 0 && (key === description || key.includes(description))
  })
}

const EXAMPLE_QUERIES = [
  {query: "wireless earbuds under $50", icon: "headphones"},
  {query: "gaming laptop under $1000", icon: "laptop_mac"},
  {query: "noise cancelling headphones", icon: "headphones"},
  {query: "mechanical keyboard", icon: "keyboard"},
  {query: "4k monitor", icon: "monitor"},
] as const

type SearchResponse = {
  count: number
  stores: number
  dealResults: DealResult[]
  productResults: ProductResult[]
  reply?: string
}

function HomeInner() {
  const {isSignedIn} = useUser()
  const params = useSearchParams()
  const router = useRouter()
  const initialQ = params?.get("q") ?? ""
  const [query, setQuery] = useState(initialQ)
  const [submittedQuery, setSubmittedQuery] = useState(initialQ)
  const [sortBy, setSortBy] = useState("Ranked Value")
  const [loading, setLoading] = useState(Boolean(initialQ))
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<SearchResponse | null>(null)
  const [saved, setSaved] = useState(false)
  const ranRef = useRef<string>("")

  useEffect(() => {
    const q = initialQ
    if (q && ranRef.current !== q) {
      ranRef.current = q
      setSubmittedQuery(q)
      void runSearch(q)
    }
  }, [initialQ])

  async function runSearch(q: string) {
    setSubmittedQuery(q)
    setLoading(true)
    setError(null)
    setData(null)
    setSaved(false)
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({query: q}),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? "Search failed")
      setData(json)
      if (typeof window !== "undefined") {
        const ph = (window as unknown as {posthog?: {capture: (e: string, p?: unknown) => void}}).posthog
        ph?.capture("search_performed", {query: q, count: json.count})
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed")
    } finally {
      setLoading(false)
    }
  }

  async function handleSearch(e?: React.FormEvent) {
    e?.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) {
      setError("Type a product to search")
      return
    }
    if (trimmed.length < 2) {
      setError("Enter at least 2 characters")
      return
    }
    ranRef.current = trimmed
    router.replace(`/?q=${encodeURIComponent(trimmed)}`)
    await runSearch(trimmed)
  }

  function runExample(example: string) {
    if (loading) return
    setQuery(example)
    setError(null)
    ranRef.current = example
    router.replace(`/?q=${encodeURIComponent(example)}`)
    void runSearch(example)
  }

  async function handleSave() {
    if (!query.trim()) return
    try {
      const res = await fetch("/api/saved-searches", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({query: query.trim()}),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error ?? "Save failed")
      }
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed")
    }
  }

  async function handleFollow(productId: string) {
    if (!isSignedIn) return
    try {
      await fetch("/api/saved-searches", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({productId}),
      })
      if (typeof window !== "undefined") {
        const ph = (window as unknown as {posthog?: {capture: (e: string, p?: unknown) => void}}).posthog
        ph?.capture("product_followed", {productId})
      }
    } catch {
      // silent
    }
  }

  function trackDealClick(deal: DealResult) {
    if (typeof window === "undefined") return
    const ph = (window as unknown as {posthog?: {capture: (e: string, p?: unknown) => void}}).posthog
    ph?.capture("deal_click_out", {dealId: deal.id, merchant: deal.merchant, url: deal.url})
  }

  function sortedDeals(deals: DealResult[]) {
    if (sortBy === "Price: Low to High") return [...deals].sort((a, b) => a.price - b.price)
    if (sortBy === "Discount %") {
      return [...deals].sort((a, b) => {
        const da = a.originalPrice ? (a.originalPrice - a.price) / a.originalPrice : 0
        const db = b.originalPrice ? (b.originalPrice - b.price) / b.originalPrice : 0
        return db - da
      })
    }
    return deals
  }

  const hasResults = data && (data.dealResults.length > 0 || data.productResults.length > 0)
  const displayedDeals = data ? sortedDeals(data.dealResults) : []
  const lowestDealPrice =
    displayedDeals.length > 0 ? Math.min(...displayedDeals.map((deal) => deal.price)) : undefined
  const trimmedQuery = query.trim()

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section className="relative overflow-hidden rounded-lg hero-gradient px-md sm:px-xl py-xl">
          <div className="absolute inset-0 hero-pattern opacity-50 pointer-events-none" aria-hidden="true" />
          <div className="relative max-w-4xl mx-auto">
            <div className="text-center mb-xl">
              <h1 className="text-display-lg text-on-surface mb-md">Search once. See every store&apos;s price.</h1>
              <p className="text-body-lg text-on-surface-variant max-w-[42rem] mx-auto">
                Type what you want in plain words. We compare stores and show the lowest price first.
              </p>
            </div>
            <form onSubmit={handleSearch} className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-raised p-md sm:p-lg flex flex-col gap-lg">
              <div className="relative w-full flex items-center">
                <Input
                  variant="hero"
                  leadingIcon="search"
                  placeholder="e.g., 'Best noise-cancelling headphones under $200'"
                  aria-label="Product search"
                  className="pr-36"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="absolute right-sm z-10">
                  <Button type="submit" disabled={loading || trimmedQuery.length === 0}>
                    {loading ? "Mining..." : "Mine Data"}
                  </Button>
                </div>
              </div>
              <div className="flex flex-col items-center gap-md">
                <div className="flex flex-wrap justify-center gap-sm">
                  {EXAMPLE_QUERIES.map((example) => (
                    <button
                      key={example.query}
                      type="button"
                      onClick={() => runExample(example.query)}
                      disabled={loading}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest/80 px-4 py-2 text-label-md text-on-surface-variant hover:border-primary hover:text-primary hover:bg-primary-fixed/40 transition-colors disabled:opacity-60"
                    >
                      <Icon name={example.icon} size={16} />
                      {example.query}
                    </button>
                  ))}
                </div>
                <p className="text-label-md text-secondary">Compares prices across stores via Google Shopping</p>
              </div>
            </form>
            {error ? <p className="text-body-md text-error mt-md text-center">{error}</p> : null}
          </div>
        </section>

        {!data && !loading ? <HowItWorks /> : null}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-lg text-body-md text-on-surface-variant">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span> Mining live sources...
          </div>
        ) : null}

        {data ? (
          <section>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-md mb-lg">
              <div>
                <p className="text-label-md text-secondary mb-1">
                  {hasResults ? `Found ${data.count} results across ${data.stores} stores` : "No results"}
                </p>
                <h2 className="text-headline-md text-on-surface">
                  {hasResults ? `${submittedQuery}` : `No matches for ${submittedQuery}`}
                </h2>
              </div>
              <div className="flex items-center gap-sm">
                {hasResults ? (
                  <>
                    <span className="text-label-md text-secondary">Sort by:</span>
                    <Select
                      options={["Ranked Value", "Price: Low to High", "Discount %"]}
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    />
                  </>
                ) : null}
                <div className="ml-2">
                  {isSignedIn ? (
                    <Button variant="secondary" onClick={handleSave} disabled={saved}>
                      {saved ? "Saved" : "Save search"}
                    </Button>
                  ) : (
                    <SignInButton mode="modal">
                      <Button variant="secondary">Save search</Button>
                    </SignInButton>
                  )}
                </div>
              </div>
            </div>

            {!hasResults ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-xl text-center">
                <p className="text-body-lg text-on-surface mb-md">No deals matched that query.</p>
                <p className="text-body-md text-on-surface-variant mb-lg">Try a broader query or browse the full catalog.</p>
                <Button variant="primary" onClick={() => setQuery("")}>Clear search</Button>
              </div>
            ) : (
              <>
                {data.dealResults.length > 0 ? (
                  <>
                    <h3 className="text-title-md text-on-surface mb-md">Deals</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-md mb-xl">
                      {displayedDeals.map((deal) => {
                        const productMatch =
                          data.productResults.find((product) => product.id === deal.productId) ??
                          findProductMatch(deal.title, data.productResults)
                        const linkedProductId = deal.productId ?? productMatch?.id
                        const productHref = linkedProductId
                          ? `/products/${linkedProductId}?offer=${encodeURIComponent(deal.id)}`
                          : undefined
                        return (
                          <DealCard
                            key={deal.id}
                            merchant={deal.merchant}
                            title={deal.title}
                            imageUrl={deal.thumbnail}
                            price={`$${deal.price.toFixed(2)}`}
                            originalPrice={deal.originalPrice ? `$${deal.originalPrice.toFixed(2)}` : undefined}
                            dropLabel={deal.discountAmount}
                            bestPrice={deal.price === lowestDealPrice}
                            dealUrl={deal.url}
                            productHref={productHref}
                            onDealClick={() => trackDealClick(deal)}
                            onFollow={isSignedIn && productMatch ? () => handleFollow(productMatch.id) : undefined}
                          />
                        )
                      })}
                    </div>
                  </>
                ) : null}

                {data.productResults.length > 0 ? (
                  <>
                    <h3 className="text-title-md text-on-surface mb-md">Products</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                      {data.productResults.map((product) => (
                        <div
                          key={product.id}
                          className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden flex flex-col shadow-card"
                        >
                          <div className="h-48 bg-white border-b border-outline-variant flex items-center justify-center p-4 overflow-hidden">
                            {product.thumbnail ? (
                              <img
                                alt={product.title}
                                src={product.thumbnail}
                                className="max-h-full max-w-full object-contain mix-blend-multiply"
                              />
                            ) : (
                              <Icon name="image" size={48} className="text-outline" />
                            )}
                          </div>
                          <div className="p-md flex flex-col flex-1">
                            <div className="text-label-sm text-secondary mb-1">{product.category}</div>
                            <h4 className="text-title-md text-on-surface mb-1">{product.title}</h4>
                            <ul className="list-disc list-inside text-body-md text-on-surface-variant mb-2">
                              {product.keyFeatures.map((f) => (
                                <li key={f}>{f}</li>
                              ))}
                            </ul>
                            {descriptionAddsValue(product) ? (
                              <p className="text-body-md text-on-surface-variant mb-3">{product.description}</p>
                            ) : null}
                            <div className="flex gap-2 mt-auto">
                              {isSignedIn ? (
                                <Button variant="primary" onClick={() => handleFollow(product.id)}>Follow</Button>
                              ) : (
                                <SignInButton mode="modal">
                                  <Button variant="primary">Follow</Button>
                                </SignInButton>
                              )}
                              <a href={`/products/${product.id}`} className="inline-flex min-h-10 items-center gap-1 text-label-md text-primary hover:underline">
                                View product <Icon name="arrow_forward" size={14} />
                              </a>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}

                {data.reply ? (
                  <div className="mt-xl bg-surface-container-low rounded-lg p-md border border-outline-variant">
                    <div className="prose prose-sm max-w-none text-body-md text-on-surface">
                      <ReactMarkdown>{data.reply}</ReactMarkdown>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </section>
        ) : null}
      </PageShell>
      <Footer />
    </>
  )
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeInner />
    </Suspense>
  )
}

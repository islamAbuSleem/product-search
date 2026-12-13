"use client"

import {useEffect, useRef, useState, Suspense} from "react"
import Link from "next/link"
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

const RESULTS_GRID_CLASS = "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"

const USELESS_CATEGORIES = ["general", "uncategorized", "unknown", "other", "products"]

function usefulCategory(category: string): string | null {
  const trimmed = category.trim()
  if (!trimmed) return null
  if (USELESS_CATEGORIES.includes(trimmed.toLowerCase())) return null
  return trimmed
}

function lowestPricesByProduct(products: ProductResult[], deals: DealResult[]): Map<string, number> {
  const lowestByProduct = new Map<string, number>()
  for (const deal of deals) {
    // Link each deal to at most one product, mirroring the deal-card href
    // logic, so a deal's price is never attributed to two products.
    const productMatch =
      products.find((product) => product.id === deal.productId) ?? findProductMatch(deal.title, products)
    const linkedProductId = deal.productId ?? productMatch?.id
    if (!linkedProductId) continue
    const current = lowestByProduct.get(linkedProductId)
    if (current === undefined || deal.price < current) lowestByProduct.set(linkedProductId, deal.price)
  }
  return lowestByProduct
}

function DealCardSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest shadow-card">
      <div className="aspect-[4/3] animate-pulse bg-surface-container-high" />
      <div className="flex flex-col gap-3 p-4">
        <div className="h-6 w-24 animate-pulse rounded-full bg-surface-container-high" />
        <div className="space-y-2">
          <div className="h-5 w-full animate-pulse rounded-sm bg-surface-container-high" />
          <div className="h-5 w-3/4 animate-pulse rounded-sm bg-surface-container-high" />
        </div>
        <div className="h-7 w-20 animate-pulse rounded-sm bg-surface-container-high" />
        <div className="h-11 w-full animate-pulse rounded-sm bg-surface-container-high" />
      </div>
    </div>
  )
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
  const [searchFailed, setSearchFailed] = useState(false)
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
    setSearchFailed(false)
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
      setSearchFailed(true)
      setError(err instanceof Error ? err.message : "Search failed")
    } finally {
      setLoading(false)
    }
  }

  async function handleSearch(e?: React.FormEvent) {
    e?.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) {
      setSearchFailed(false)
      setError("Type a product to search")
      return
    }
    if (trimmed.length < 2) {
      setSearchFailed(false)
      setError("Enter at least 2 characters")
      return
    }
    ranRef.current = trimmed
    router.replace(`/?q=${encodeURIComponent(trimmed)}`)
    await runSearch(trimmed)
  }

  function retrySearch() {
    const q = submittedQuery.trim()
    if (!q || loading) return
    void runSearch(q)
  }

  function runExample(example: string) {
    if (loading) return
    setQuery(example)
    setError(null)
    setSearchFailed(false)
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
      setSearchFailed(false)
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
  const lowestPriceByProduct = data
    ? lowestPricesByProduct(data.productResults, data.dealResults)
    : new Map<string, number>()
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
            {error ? (
              <div
                role="alert"
                className="mt-md flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest px-md py-md text-center shadow-card sm:flex-row"
              >
                <p className="text-body-md text-on-surface">{error}</p>
                {searchFailed && submittedQuery.trim() ? (
                  <Button variant="secondary" onClick={retrySearch} disabled={loading}>
                    Retry search
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        {!data && !loading ? <HowItWorks /> : null}

        {loading ? (
          <section aria-busy="true">
            <div
              role="status"
              className="mb-md flex items-center justify-center gap-2 py-md text-body-md text-on-surface-variant"
            >
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span> Mining live sources...
            </div>
            <div className={RESULTS_GRID_CLASS}>
              {Array.from({length: 8}).map((_, index) => (
                <DealCardSkeleton key={index} />
              ))}
            </div>
          </section>
        ) : null}

        {data ? (
          <section>
            <div className="sticky top-[72px] z-30 mb-lg rounded-lg border border-outline-variant bg-surface-container-lowest/95 px-md py-3 shadow-card backdrop-blur">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="text-label-md text-secondary">
                    {hasResults ? `Found ${data.count} results across ${data.stores} stores` : "No results"}
                  </p>
                  <h2 className="truncate text-headline-md text-on-surface">
                    {hasResults ? `${submittedQuery}` : `No matches for ${submittedQuery}`}
                  </h2>
                </div>
                <div className="flex items-center gap-2 sm:gap-sm">
                  {hasResults ? (
                    <>
                      <label htmlFor="results-sort" className="sr-only text-label-md text-secondary min-[480px]:not-sr-only">
                        Sort by:
                      </label>
                      <Select
                        id="results-sort"
                        className="min-h-11 min-w-0 flex-1 sm:flex-none"
                        options={["Ranked Value", "Price: Low to High", "Discount %"]}
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                      />
                    </>
                  ) : null}
                  <div className="ml-auto shrink-0 sm:ml-2">
                    {isSignedIn ? (
                      <Button variant="secondary" className="min-h-11" onClick={handleSave} disabled={saved}>
                        {saved ? "Saved" : "Save search"}
                      </Button>
                    ) : (
                      <SignInButton mode="modal">
                        <Button variant="secondary" className="min-h-11">Save search</Button>
                      </SignInButton>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {!hasResults ? (
              <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-xl text-center shadow-card">
                <Icon name="search_off" size={40} className="mx-auto mb-md text-outline" />
                <p className="text-body-lg text-on-surface mb-md">No deals matched that query.</p>
                <p className="text-body-md text-on-surface-variant mb-lg">
                  Try a broader query, or browse the full catalog of recent deals.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="primary"
                    onClick={() => {
                      setQuery("")
                      setSubmittedQuery("")
                      setData(null)
                      setError(null)
                      setSearchFailed(false)
                      ranRef.current = ""
                      router.replace("/")
                    }}
                  >
                    Clear search
                  </Button>
                  <Link
                    href="/deals"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-outline-variant bg-surface-container-lowest px-md py-sm text-label-md text-on-surface shadow-card transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    Browse deals
                    <Icon name="arrow_forward" size={16} />
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {data.dealResults.length > 0 ? (
                  <>
                    <h3 className="text-title-md text-on-surface mb-md">Deals</h3>
                    <div className={`${RESULTS_GRID_CLASS} mb-xl`}>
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
                            bestPrice={displayedDeals.length > 1 && deal.price === lowestDealPrice}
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
                    <div className={RESULTS_GRID_CLASS}>
                      {data.productResults.map((product) => {
                        const category = usefulCategory(product.category)
                        const lowestPrice = lowestPriceByProduct.get(product.id)
                        return (
                          <div
                            key={product.id}
                            className="flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest shadow-card"
                          >
                            <div className="flex h-36 items-center justify-center overflow-hidden border-b border-outline-variant bg-white p-3">
                              {product.thumbnail ? (
                                <img
                                  alt={product.title}
                                  src={product.thumbnail}
                                  className="max-h-full max-w-full rounded-md object-contain outline-1 outline-solid -outline-offset-1 outline-outline-variant"
                                />
                              ) : (
                                <Icon name="image" size={40} className="text-outline" />
                              )}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col p-4">
                              <div className="mb-1 min-h-4 truncate text-label-sm text-secondary">
                                {category ?? ""}
                              </div>
                              <h4 className="line-clamp-2 min-h-12 text-title-md text-on-surface">
                                {product.title}
                              </h4>
                              <div className="mt-auto">
                                <div className="flex min-h-7 flex-wrap items-baseline gap-x-1.5 pt-3">
                                  {lowestPrice !== undefined ? (
                                    <>
                                      <span className="text-label-sm text-secondary">From</span>
                                      <span className="text-xl font-extrabold leading-7 text-primary">
                                        ${lowestPrice.toFixed(2)}
                                      </span>
                                      <span className="text-label-sm text-secondary">lowest known price</span>
                                    </>
                                  ) : null}
                                </div>
                                <div className="mt-3 flex flex-col gap-2 min-[480px]:flex-row">
                                  <a
                                    href={`/products/${product.id}`}
                                    className="inline-flex min-h-11 w-full min-w-0 flex-1 items-center justify-center gap-2 rounded-sm bg-primary-gradient px-4 py-2.5 text-title-md text-on-primary shadow-card transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background min-[480px]:w-auto"
                                  >
                                    <span className="truncate">View product</span>
                                    <Icon name="arrow_forward" size={16} className="shrink-0" />
                                  </a>
                                  {isSignedIn ? (
                                    <Button
                                      variant="secondary"
                                      className="min-h-11 w-full shrink-0 min-[480px]:w-auto"
                                      aria-label={`Follow ${product.title}`}
                                      onClick={() => handleFollow(product.id)}
                                    >
                                      <Icon name="favorite" size={16} />
                                      Follow
                                    </Button>
                                  ) : (
                                    <SignInButton mode="modal">
                                      <Button
                                        variant="secondary"
                                        className="min-h-11 w-full shrink-0 min-[480px]:w-auto"
                                        aria-label={`Follow ${product.title}`}
                                      >
                                        <Icon name="favorite" size={16} />
                                        Follow
                                      </Button>
                                    </SignInButton>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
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

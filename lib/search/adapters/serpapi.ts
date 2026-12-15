import {parseUsdPriceText} from "../budget.ts"
import type {RawListing} from "./types"

function parsePrice(value: unknown): number | undefined {
  if (typeof value === "number") return value
  if (typeof value === "string") {
    const n = Number(value.replace(/[^0-9.]/g, ""))
    return Number.isFinite(n) ? n : undefined
  }
  return undefined
}

const FOREIGN_CURRENCY_CODE = /\b(CAD|EUR|GBP|JPY|AUD|NZD|CHF|CNY|INR|MXN|BRL|ZAR|SEK|NOK|DKK|PLN|HKD|SGD|KRW|TRY)\b/i

/**
 * Currency evidence captured at the source boundary. The numeric price alone
 * (after stripping symbols) is not evidence, and neither is a bare SerpAPI
 * extracted_price: the gl=us request locale is a search setting, not proof
 * of an individual offer's currency. Only a strict USD price text counts as
 * USD; foreign or unknown display text ("See price in cart") does not.
 */
function currencyEvidence(priceText: unknown): string | undefined {
  if (typeof priceText === "string" && priceText.trim()) {
    const foreign = FOREIGN_CURRENCY_CODE.exec(priceText)
    if (foreign) return foreign[1].toUpperCase()
    if (priceText.includes("£")) return "GBP"
    if (priceText.includes("€")) return "EUR"
    if (priceText.includes("₹")) return "INR"
    if (priceText.includes("¥")) return "JPY"
    if (/CA\$|C\$/i.test(priceText)) return "CAD"
    if (parseUsdPriceText(priceText) !== null) return "USD"
    return undefined
  }
  // No price text: a bare extracted number carries no currency evidence.
  return undefined
}

function httpUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined
  } catch {
    return undefined
  }
}

/** Only accept a direct link when the source really returned a merchant URL. */
function merchantUrl(value: unknown): string | undefined {
  const url = httpUrl(value)
  if (!url) return undefined
  const host = new URL(url).hostname
  return host === "google.com" || host.endsWith(".google.com") ? undefined : url
}

function immersiveToken(value: unknown): string | undefined {
  const url = httpUrl(value)
  if (!url) return undefined
  return new URL(url).searchParams.get("page_token") ?? undefined
}

export async function fetchSerpApi(query: string, scope: string[]): Promise<RawListing[]> {
  const key = process.env.SERPAPI_KEY
  if (!key) return []
  const trimmed = query.trim()
  if (!trimmed) return []

  const params = new URLSearchParams({
    engine: "google_shopping",
    q: trimmed,
    api_key: key,
    gl: "us",
    hl: "en",
  })

  try {
    const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      // SerpAPI is server-only; cache for 60s to avoid rate-limit hammering
      next: {revalidate: 60},
    })
    if (!res.ok) return []
    const data = (await res.json()) as {
      shopping_results?: Array<{
        title?: string
        link?: string
        product_link?: string
        serpapi_immersive_product_api?: string
        product_photos?: string[]
        price?: string
        extracted_price?: number
        tag?: string
        source?: string
        snippet?: string
        extensions?: string[]
      }>
    }
    const results = data.shopping_results ?? []
    const allowed = scope.map((s) => s.toLowerCase())
    const listings: RawListing[] = []
    for (const r of results) {
      if (!r.title || !r.product_link) continue
      const site = (r.source ?? r.tag ?? "Unknown").trim() || "Unknown"
      if (allowed.length > 0 && !allowed.includes(site.toLowerCase())) continue
      const price = parsePrice(r.extracted_price ?? r.price)
      if (price === undefined) continue
      const thumb =
        (r as {thumbnail?: string; serpapi_thumbnail?: string; product_photos?: string[]}).thumbnail ??
        (r as {serpapi_thumbnail?: string}).serpapi_thumbnail ??
        r.product_photos?.[0]
      listings.push({
        title: r.title,
        price,
        currency: currencyEvidence(r.price),
        priceText: typeof r.price === "string" ? r.price : undefined,
        originalPrice: parsePrice((r as {extracted_old_price?: number; old_price?: string}).extracted_old_price ?? (r as {old_price?: string}).old_price),
        url: r.product_link,
        directUrl: merchantUrl(r.link),
        immersiveToken: immersiveToken(r.serpapi_immersive_product_api),
        thumbnail: thumb,
        site,
        description: r.snippet ?? r.extensions?.join(" ") ?? r.title,
      })
      if (listings.length >= 12) break
    }
    return listings
  } catch {
    return []
  }
}

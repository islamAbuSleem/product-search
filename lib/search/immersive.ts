import type {DealResult} from "./schema"
import {consumeImmersiveCall, getImmersiveCache, setImmersiveCache} from "./storage"

const TIMEOUT_MS = 5000
const FAILURE_TTL_SECONDS = 60 * 10

function merchantKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\.(com|net|org|co|shop|us)$/, "")
    .replace(/[^a-z0-9]/g, "")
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

/**
 * Failed lookups (non-OK response, timeout, or throw) are cached briefly so a
 * broken token is retried soon instead of on every request. Successful
 * lookups keep the default 7-day cache.
 */
async function cacheFailure(deal: DealResult): Promise<void> {
  await setImmersiveCache(
    deal.id,
    {directUrl: null, merchant: deal.merchant, fetchedAt: new Date().toISOString()},
    {ttlSeconds: FAILURE_TTL_SECONDS},
  )
}

/**
 * Resolve the exact merchant listing for one offer.
 *
 * Called only from the product page. The search route must never spend
 * immersive API credits, so nothing here is imported by `/api/search`.
 */
export async function resolveDirectMerchantUrl(deal: DealResult): Promise<string | undefined> {
  if (deal.directUrl) return deal.directUrl
  if (!deal.immersiveToken) return undefined
  const apiKey = process.env.SERPAPI_KEY
  if (!apiKey) return undefined

  const cached = await getImmersiveCache(deal.id)
  if (cached) return cached.directUrl ?? undefined

  if (!(await consumeImmersiveCall())) return undefined

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const params = new URLSearchParams({
      engine: "google_immersive_product",
      page_token: deal.immersiveToken,
      api_key: apiKey,
    })
    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
    if (!response.ok) {
      await cacheFailure(deal)
      return undefined
    }

    const data = (await response.json()) as {
      product_results?: {stores?: Array<{name?: string; link?: string}>}
    }
    const wanted = merchantKey(deal.merchant)
    const match = (data.product_results?.stores ?? []).find(
      (store) => store.link && wanted.length > 0 && merchantKey(store.name ?? "") === wanted,
    )
    const directUrl = match ? httpUrl(match.link) : undefined

    await setImmersiveCache(deal.id, {
      directUrl: directUrl ?? null,
      merchant: deal.merchant,
      fetchedAt: new Date().toISOString(),
    })

    return directUrl
  } catch (error) {
    await cacheFailure(deal)
    console.error("[immersive] lookup failed:", error instanceof Error ? error.message : "unknown error")
    return undefined
  } finally {
    clearTimeout(timeout)
  }
}

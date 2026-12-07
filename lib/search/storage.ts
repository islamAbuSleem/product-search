import type {DealResult, ProductResult} from "./schema"
import {normalizeTitle} from "./dedupe"

/**
 * Server-only JSON store for search results.
 *
 * On Cloudflare Workers this uses the `DEALS_KV` binding. Local `next dev` has
 * no Workers runtime, so it falls back to a process-wide in-memory map. Search
 * results are never written to Sanity.
 */

const TTL_SECONDS = 60 * 60 * 24 * 7
const PRODUCTS_INDEX = "index:products"
const DEALS_INDEX = "index:deals"
const MAX_PRODUCTS = 60
const MAX_DEALS = 120
const MEMORY_LIMIT = 500

type KVNamespaceLike = {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: {expirationTtl?: number}): Promise<void>
}

type MemoryEntry = {value: string; expiresAt: number}

const globalStore = globalThis as typeof globalThis & {
  __vertexSearchStore?: Map<string, MemoryEntry>
}

const memory = globalStore.__vertexSearchStore ?? new Map<string, MemoryEntry>()
globalStore.__vertexSearchStore = memory

let bindingPromise: Promise<KVNamespaceLike | null> | null = null

async function loadBinding(): Promise<KVNamespaceLike | null> {
  try {
    // Runtime-only module: bundled on Workers, absent in plain Node.
    const workers = (await import(
      /* webpackIgnore: true */ /* turbopackIgnore: true */ "cloudflare:workers"
    )) as {
      env?: {DEALS_KV?: KVNamespaceLike}
    }
    return workers.env?.DEALS_KV ?? null
  } catch {
    return null
  }
}

function getBinding(): Promise<KVNamespaceLike | null> {
  if (!bindingPromise) {
    bindingPromise = loadBinding().then((kv) => {
      const isDevelopment = typeof process !== "undefined" && process.env.NODE_ENV === "development"
      if (!kv && !isDevelopment) {
        console.error("[storage] DEALS_KV binding is missing; falling back to in-memory storage")
      }
      return kv
    })
  }
  return bindingPromise
}

function memoryGet(key: string): string | null {
  const entry = memory.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    memory.delete(key)
    return null
  }
  return entry.value
}

function memoryPut(key: string, value: string, ttlSeconds: number) {
  if (!memory.has(key) && memory.size >= MEMORY_LIMIT) {
    const oldest = memory.keys().next().value
    if (oldest) memory.delete(oldest)
  }
  memory.set(key, {value, expiresAt: Date.now() + ttlSeconds * 1000})
}

async function putJson(key: string, value: unknown, ttlSeconds = TTL_SECONDS): Promise<void> {
  const serialized = JSON.stringify(value)
  const kv = await getBinding()
  if (kv) {
    try {
      await kv.put(key, serialized, {expirationTtl: ttlSeconds})
      return
    } catch (error) {
      console.error(`[storage] KV put failed for ${key}`, error)
    }
  }
  memoryPut(key, serialized, ttlSeconds)
}

async function getJson<T>(key: string): Promise<T | null> {
  const kv = await getBinding()
  let raw: string | null = null
  if (kv) {
    try {
      raw = await kv.get(key)
    } catch (error) {
      console.error(`[storage] KV get failed for ${key}`, error)
    }
  }
  if (raw == null) raw = memoryGet(key)
  if (raw == null) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export type StoredProduct = {
  product: ProductResult
  query: string
  createdAt: string
  offerIds: string[]
}

export type StoredDeal = {
  deal: DealResult
  query: string
  createdAt: string
  productId?: string
}

export type RecentDeal = DealResult & {
  query: string
  storedAt: string
  productId?: string
}

const STATS_TOTAL_SEARCHES = "stats:total-searches"
const STATS_TOP_QUERIES = "stats:top-queries"
const MAX_TRACKED_QUERIES = 20

export type QueryCount = {query: string; count: number}

export type SearchActivity = {
  totalSearches: number
  topQueries: QueryCount[]
}

/**
 * Best-effort search counter kept in the same store as the results, with the
 * same 7-day TTL. KV has no atomic increment, so concurrent searches can lose
 * an update; this is for activity display, not billing.
 */
export async function recordSearchActivity(query: string): Promise<void> {
  const trimmed = query.trim()
  if (!trimmed) return

  const [storedTotal, storedQueries] = await Promise.all([
    getJson<number>(STATS_TOTAL_SEARCHES),
    getJson<QueryCount[]>(STATS_TOP_QUERIES),
  ])

  const total = (typeof storedTotal === "number" ? storedTotal : 0) + 1
  const key = normalizeTitle(trimmed)
  const queries = (Array.isArray(storedQueries) ? storedQueries : []).filter(
    (entry): entry is QueryCount =>
      Boolean(entry) && typeof entry.query === "string" && entry.query.length > 0,
  )
  const isNewQuery = !queries.some((entry) => normalizeTitle(entry.query) === key)

  let tracked: QueryCount[]
  if (isNewQuery) {
    const kept = [...queries]
    if (kept.length >= MAX_TRACKED_QUERIES) {
      // Replace the lowest count; ties go to the oldest entry (first in the list).
      let removeAt = 0
      for (let index = 1; index < kept.length; index++) {
        if (kept[index].count < kept[removeAt].count) removeAt = index
      }
      kept.splice(removeAt, 1)
    }
    tracked = [...kept, {query: trimmed, count: 1}]
  } else {
    tracked = queries.map((entry) =>
      normalizeTitle(entry.query) === key
        ? {...entry, count: (typeof entry.count === "number" ? entry.count : 0) + 1}
        : entry,
    )
  }

  tracked.sort((a, b) => b.count - a.count)

  await Promise.all([
    putJson(STATS_TOTAL_SEARCHES, total),
    putJson(STATS_TOP_QUERIES, tracked.slice(0, MAX_TRACKED_QUERIES)),
  ])
}

export async function getSearchActivity(): Promise<SearchActivity> {
  const [total, queries] = await Promise.all([
    getJson<number>(STATS_TOTAL_SEARCHES),
    getJson<QueryCount[]>(STATS_TOP_QUERIES),
  ])

  return {
    totalSearches: typeof total === "number" && total > 0 ? total : 0,
    topQueries: Array.isArray(queries)
      ? queries.filter(
          (entry) =>
            entry &&
            typeof entry.query === "string" &&
            entry.query.length > 0 &&
            typeof entry.count === "number" &&
            entry.count > 0,
        )
      : [],
  }
}

const IMMERSIVE_PREFIX = "immersive:"
const IMMERSIVE_DAILY_PREFIX = "stats:immersive-calls:"
const MAX_IMMERSIVE_CALLS_PER_DAY = 20

export type ImmersiveCacheEntry = {
  directUrl: string | null
  merchant: string
  fetchedAt: string
}

export async function getImmersiveCache(dealId: string): Promise<ImmersiveCacheEntry | null> {
  return getJson<ImmersiveCacheEntry>(`${IMMERSIVE_PREFIX}${dealId}`)
}

export async function setImmersiveCache(
  dealId: string,
  entry: ImmersiveCacheEntry,
  options: {ttlSeconds?: number} = {},
): Promise<void> {
  await putJson(`${IMMERSIVE_PREFIX}${dealId}`, entry, options.ttlSeconds)
}

/**
 * Best-effort daily budget for immersive lookups. KV has no atomic increment,
 * so concurrent requests can slightly overshoot the cap.
 */
export async function consumeImmersiveCall(): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10)
  const key = `${IMMERSIVE_DAILY_PREFIX}${day}`
  const stored = await getJson<number>(key)
  const next = (typeof stored === "number" ? stored : 0) + 1
  if (next > MAX_IMMERSIVE_CALLS_PER_DAY) return false
  await putJson(key, next, 60 * 60 * 48)
  return true
}

async function pushIndex(key: string, ids: string[], max: number): Promise<void> {
  if (ids.length === 0) return
  const existing = (await getJson<string[]>(key)) ?? []
  const incoming = new Set(ids)
  const merged = [...ids, ...existing.filter((id) => !incoming.has(id))].slice(0, max)
  await putJson(key, merged)
}

/**
 * Persist every validated result under its content-derived id before the API
 * response is sent. Indexes are best-effort and only feed the recent-deals and
 * My Searching surfaces.
 */
export async function recordSearchResults(args: {
  query: string
  dealResults: DealResult[]
  productResults: ProductResult[]
}): Promise<void> {
  const createdAt = new Date().toISOString()
  const productIds = new Set(args.productResults.map((p) => p.id))
  const productIdByTitle = new Map(args.productResults.map((p) => [normalizeTitle(p.title), p.id]))
  const offerIdsByProduct = new Map<string, string[]>()

  for (const deal of args.dealResults) {
    const linked = deal.productId && productIds.has(deal.productId) ? deal.productId : undefined
    const productId = linked ?? productIdByTitle.get(normalizeTitle(deal.title))
    if (!productId) continue
    const offerIds = offerIdsByProduct.get(productId) ?? []
    offerIds.push(deal.id)
    offerIdsByProduct.set(productId, offerIds)
  }

  const writes: Promise<void>[] = []

  for (const product of args.productResults) {
    const stored: StoredProduct = {
      product,
      query: args.query,
      createdAt,
      offerIds: offerIdsByProduct.get(product.id) ?? [],
    }
    writes.push(putJson(product.id, stored))
  }

  for (const deal of args.dealResults) {
    const linked = deal.productId && productIds.has(deal.productId) ? deal.productId : undefined
    const stored: StoredDeal = {
      deal,
      query: args.query,
      createdAt,
      productId: linked ?? productIdByTitle.get(normalizeTitle(deal.title)),
    }
    writes.push(putJson(deal.id, stored))
  }

  await Promise.all(writes)

  await Promise.all([
    pushIndex(PRODUCTS_INDEX, args.productResults.map((p) => p.id), MAX_PRODUCTS),
    pushIndex(DEALS_INDEX, args.dealResults.map((d) => d.id), MAX_DEALS),
  ])
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function getStoredProduct(
  id: string,
  options: {retryOnMiss?: boolean} = {},
): Promise<StoredProduct | null> {
  const found = await getJson<StoredProduct>(id)
  if (found || !options.retryOnMiss) return found
  // One short retry covers KV eventual consistency right after a search.
  await sleep(300)
  return getJson<StoredProduct>(id)
}

export async function getStoredDeal(id: string): Promise<StoredDeal | null> {
  return getJson<StoredDeal>(id)
}

export async function getStoredDeals(ids: string[]): Promise<DealResult[]> {
  const unique = [...new Set(ids)]
  const stored = await Promise.all(unique.map((id) => getStoredDeal(id)))
  return stored.filter((item): item is StoredDeal => Boolean(item)).map((item) => item.deal)
}

export async function listRecentDeals(): Promise<RecentDeal[]> {
  const ids = (await getJson<string[]>(DEALS_INDEX)) ?? []
  const stored = await Promise.all(ids.map((id) => getStoredDeal(id)))
  return stored
    .filter((item): item is StoredDeal => Boolean(item))
    .map(({deal, query, createdAt, productId}) => ({
      ...deal,
      query,
      storedAt: createdAt,
      productId,
    }))
}

export async function listRecentDealsByMerchant(merchant: string): Promise<RecentDeal[]> {
  const key = merchant.toLowerCase()
  return (await listRecentDeals()).filter((deal) => deal.merchant.toLowerCase() === key)
}

export async function listRecentProducts(): Promise<StoredProduct[]> {
  const ids = (await getJson<string[]>(PRODUCTS_INDEX)) ?? []
  const stored = await Promise.all(ids.map((id) => getStoredProduct(id)))
  return stored.filter((item): item is StoredProduct => Boolean(item))
}

export async function productExists(id: string): Promise<boolean> {
  return (await getStoredProduct(id)) !== null
}

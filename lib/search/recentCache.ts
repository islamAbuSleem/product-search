import type {DealResult, ProductResult} from "./schema"

type CachedProduct = ProductResult & {offers: DealResult[]; query: string; storedAt: number}
type CachedDeal = DealResult & {productId: string; query: string; storedAt: number}

const MAX_PRODUCTS = 60
const MAX_DEALS = 120

const products = new Map<string, CachedProduct>()
const deals: CachedDeal[] = []
const productIndexByTitle = new Map<string, string>()

function keyTitle(title: string): string {
  return title.toLowerCase().replace(/\s+/g, " ").trim()
}

function trimDeals() {
  while (deals.length > MAX_DEALS) deals.shift()
}

function trimProducts() {
  if (products.size <= MAX_PRODUCTS) return
  const overflow = products.size - MAX_PRODUCTS
  const oldest = Array.from(products.entries())
    .sort((a, b) => a[1].storedAt - b[1].storedAt)
    .slice(0, overflow)
  for (const [id] of oldest) {
    products.delete(id)
    for (const [k, v] of productIndexByTitle) {
      if (v === id) productIndexByTitle.delete(k)
    }
  }
}

export function recordSearch(args: {
  query: string
  dealResults: DealResult[]
  productResults: ProductResult[]
}) {
  const now = Date.now()
  const titleToProductId = new Map<string, string>()

  for (let i = 0; i < args.productResults.length; i += 1) {
    const product = args.productResults[i]
    const id = `p-${i}-${product.title.length}-${product.title.charCodeAt(0) || 0}`
    const offers: DealResult[] = []
    const cached: CachedProduct = {
      ...product,
      offers,
      query: args.query,
      storedAt: now,
    }
    products.set(id, cached)
    titleToProductId.set(keyTitle(product.title), id)
    productIndexByTitle.set(keyTitle(product.title), id)
  }

  for (let i = 0; i < args.dealResults.length; i += 1) {
    const deal = args.dealResults[i]
    const productId = titleToProductId.get(keyTitle(deal.title)) ?? productIndexByTitle.get(keyTitle(deal.title)) ?? ""
    const id = `d-${i}-${deal.title.length}-${deal.url.length}-${now.toString(36)}`
    const cachedDeal: CachedDeal = {...deal, id, productId, query: args.query, storedAt: now}
    deals.push(cachedDeal)
    if (productId) {
      const product = products.get(productId)
      if (product && !product.offers.some((o) => o.url === deal.url)) {
        product.offers.push({...deal, id})
      }
    }
  }

  trimDeals()
  trimProducts()
}

export function listRecentDeals(): CachedDeal[] {
  return [...deals].sort((a, b) => b.storedAt - a.storedAt)
}

export function listRecentDealsByMerchant(merchant: string): CachedDeal[] {
  const m = merchant.toLowerCase()
  return listRecentDeals().filter((d) => d.merchant.toLowerCase() === m)
}

export function getProduct(id: string): CachedProduct | undefined {
  return products.get(id)
}

export function getDeal(id: string): CachedDeal | undefined {
  return deals.find((d) => d.id === id)
}

export function listRecentProducts(): CachedProduct[] {
  return Array.from(products.values()).sort((a, b) => b.storedAt - a.storedAt)
}

export function knownProductIds(): string[] {
  return Array.from(products.keys())
}

import type {DealResult, ProductResult} from "./schema"

export function normalizeTitle(title: string): string {
  return title.toLowerCase().trim().replace(/\s+/g, " ")
}

function merchantKey(merchant: string): string {
  return merchant.toLowerCase().trim().replace(/\s+/g, " ")
}

/** Exact normalized match first, then a conservative containment match. */
export function titlesMatch(a: string, b: string): boolean {
  const first = normalizeTitle(a)
  const second = normalizeTitle(b)
  if (first === second) return true
  if (first.length < 6 || second.length < 6) return false
  return first.includes(second) || second.includes(first)
}

/**
 * Group deals by normalized title + merchant. Keep the cheapest offer in each
 * group and preserve the exact listing URL that came back from the source.
 */
export function dedupeDeals<T extends DealResult>(deals: T[]): T[] {
  const cheapest = new Map<string, T>()
  for (const deal of deals) {
    const key = `${normalizeTitle(deal.title)}::${merchantKey(deal.merchant)}`
    const current = cheapest.get(key)
    if (!current || deal.price < current.price) cheapest.set(key, deal)
  }
  return [...cheapest.values()]
}

/** Group products by normalized title and merge useful fields from duplicates. */
export function dedupeProducts<T extends ProductResult>(products: T[]): T[] {
  const byTitle = new Map<string, T>()
  for (const product of products) {
    const key = normalizeTitle(product.title)
    const current = byTitle.get(key)
    if (!current) {
      byTitle.set(key, {...product, keyFeatures: [...product.keyFeatures]})
      continue
    }
    if (!current.thumbnail && product.thumbnail) current.thumbnail = product.thumbnail
    const features = new Set(current.keyFeatures.filter(Boolean))
    for (const feature of product.keyFeatures) {
      if (feature) features.add(feature)
    }
    current.keyFeatures = [...features].slice(0, 5)
  }
  return [...byTitle.values()]
}

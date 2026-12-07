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
function featureKey(value: string): string {
  return normalizeTitle(value).replace(/[.!?]+$/, "")
}

/**
 * Normalize features against each other and against the description, so the
 * same sentence never appears twice on a product card.
 */
function cleanFeatures(features: string[], description: string): string[] {
  const seen = new Set<string>()
  const descriptionKey = featureKey(description)
  const cleaned: string[] = []
  for (const feature of features) {
    const trimmed = feature.trim()
    if (!trimmed) continue
    const key = featureKey(trimmed)
    if (!key || seen.has(key)) continue
    if (descriptionKey && descriptionKey.includes(key)) continue
    seen.add(key)
    cleaned.push(trimmed)
  }
  return cleaned.slice(0, 5)
}

export function dedupeProducts<T extends ProductResult>(products: T[]): T[] {
  const byTitle = new Map<string, T>()
  for (const product of products) {
    const key = normalizeTitle(product.title)
    const current = byTitle.get(key)
    if (!current) {
      byTitle.set(key, {
        ...product,
        keyFeatures: cleanFeatures(product.keyFeatures, product.description),
      })
      continue
    }
    if (!current.thumbnail && product.thumbnail) current.thumbnail = product.thumbnail
    if (product.description.length > current.description.length) current.description = product.description
    current.keyFeatures = cleanFeatures(
      [...current.keyFeatures, ...product.keyFeatures],
      current.description,
    )
  }
  return [...byTitle.values()]
}

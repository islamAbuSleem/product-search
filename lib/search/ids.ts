import {normalizeTitle} from "./dedupe"

/**
 * Deterministic, content-derived ids. The same result keeps the same id across
 * searches, and different results never overwrite each other. This is a
 * non-cryptographic hash: ids are opaque keys, not security tokens.
 */
function hash32(value: string, seed: number): string {
  let hash = seed >>> 0
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, "0")
}

function shortHash(value: string): string {
  return hash32(value, 0x811c9dc5) + hash32(value, 0x9e3779b9)
}

export function productIdForTitle(title: string): string {
  return `product-${shortHash(normalizeTitle(title))}`
}

export function dealIdForListing(title: string, merchant: string): string {
  return `deal-${shortHash(`${normalizeTitle(title)}\u0000${normalizeTitle(merchant)}`)}`
}

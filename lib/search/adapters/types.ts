export type RawListing = {
  title: string
  price: number
  /** ISO currency evidence captured from the source, when available. */
  currency?: string
  /** Raw price text exactly as returned by the source, when available. */
  priceText?: string
  originalPrice?: number
  url: string
  directUrl?: string
  immersiveToken?: string
  thumbnail?: string
  site: string
  description?: string
  source?: "live" | "mock:amazon" | "mock:ebay" | "mock:walmart"
}

export type Adapter = (query: string, scope: string[]) => Promise<RawListing[]>

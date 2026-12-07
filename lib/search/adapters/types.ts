export type RawListing = {
  title: string
  price: number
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

export type Merchant = {
  key: string
  name: string
  baseUrl: string
  description: string
  categories: string[]
}

export const MERCHANTS: Merchant[] = [
  {
    key: "Amazon",
    name: "Amazon",
    baseUrl: "https://www.amazon.com",
    description: "Wide catalog of consumer electronics, home goods, and apparel with Prime-eligible listings.",
    categories: ["Electronics", "Home", "Computers", "Audio", "Mobile"],
  },
  {
    key: "eBay",
    name: "eBay",
    baseUrl: "https://www.ebay.com",
    description: "Auction and Buy It Now marketplace with strong used and refurbished inventory.",
    categories: ["Collectibles", "Refurbished", "Electronics", "Fashion", "Home"],
  },
  {
    key: "Walmart",
    name: "Walmart",
    baseUrl: "https://www.walmart.com",
    description: "Mass-market retailer covering groceries, electronics, and everyday essentials.",
    categories: ["Groceries", "Electronics", "Home", "Toys", "Apparel"],
  },
]

export function getMerchant(key: string): Merchant | undefined {
  return MERCHANTS.find((m) => m.key.toLowerCase() === key.toLowerCase())
}

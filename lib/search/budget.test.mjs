import assert from "node:assert/strict"
import {describe, it} from "node:test"

import {fetchSerpApi} from "./adapters/serpapi.ts"
import {
  filterDealsByBudget,
  hasVerifiedUsdPrice,
  isWithinBudget,
  parseExplicitBudget,
  parseUsdPriceText,
  productsWithInBudgetOffers,
  selectVerifiedBudgetListings,
  verifiedUsdPriceCents,
} from "./budget.ts"

const deal = (title, price, extra = {}) => ({
  id: `deal-${title}`,
  merchant: "Amazon",
  productLabel: title,
  title,
  description: title,
  url: "https://www.amazon.com/dp/x",
  ...extra,
  price,
})

const product = (id, title) => ({
  id,
  category: "Computers",
  title,
  keyFeatures: [],
  description: title,
})

describe("parseExplicitBudget", () => {
  it("parses strict caps with commas and cents", () => {
    assert.deepEqual(parseExplicitBudget("gaming laptop under $1000"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("gaming laptop below $1,000"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("headphones below $1,000.50"), {amount: 1000.5, inclusive: false})
  })

  it("parses inclusive caps", () => {
    assert.deepEqual(parseExplicitBudget("gaming laptop up to $1,000"), {amount: 1000, inclusive: true})
    assert.deepEqual(parseExplicitBudget("gaming laptop max $1000"), {amount: 1000, inclusive: true})
  })

  it("does not infer a budget from specs, model numbers, or 'cheap'", () => {
    assert.equal(parseExplicitBudget("gaming laptop 1500 16gb ram"), null)
    assert.equal(parseExplicitBudget("cheap gaming laptop"), null)
    assert.equal(parseExplicitBudget("laptop $1000"), null)
    assert.equal(parseExplicitBudget("phone under 200 grams"), null)
  })

  it("keeps the most restrictive cap when several are stated", () => {
    assert.deepEqual(parseExplicitBudget("laptop under $1200 or up to $1000"), {
      amount: 1000,
      inclusive: true,
    })
    assert.deepEqual(parseExplicitBudget("laptop up to $1000, under $1000"), {
      amount: 1000,
      inclusive: false,
    })
  })
})

describe("isWithinBudget", () => {
  const under1000 = parseExplicitBudget("laptop under $1000")
  const upTo1000 = parseExplicitBudget("laptop up to $1000")

  it("$999.99 passes 'under $1000'", () => {
    assert.equal(isWithinBudget(999.99, under1000), true)
    assert.equal(isWithinBudget(999.99, upTo1000), true)
  })

  it("exactly $1,000 fails 'under' but passes 'up to'", () => {
    assert.equal(isWithinBudget(1000, under1000), false)
    assert.equal(isWithinBudget(1000, upTo1000), true)
  })

  it("$1,449.99 fails both", () => {
    assert.equal(isWithinBudget(1449.99, under1000), false)
    assert.equal(isWithinBudget(1449.99, upTo1000), false)
  })

  it("compares in integer cents at the boundary", () => {
    // 999.999 rounds to 100,000 cents, i.e. exactly $1,000.
    assert.equal(isWithinBudget(999.999, under1000), false)
    assert.equal(isWithinBudget(999.999, upTo1000), true)
    // Anything below 999.995 rounds under $1,000.
    assert.equal(isWithinBudget(999.994, under1000), true)
    assert.equal(isWithinBudget(1000.01, upTo1000), false)
  })

  it("rejects invalid prices on capped searches, keeps them uncapped", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -1, "999.99", null, undefined]) {
      assert.equal(isWithinBudget(bad, under1000), false, `capped: ${String(bad)}`)
      assert.equal(isWithinBudget(bad, null), true, `uncapped: ${String(bad)}`)
    }
  })
})

describe("AI path fixtures (grounded deals carry the current source price)", () => {
  const budget = parseExplicitBudget("gaming laptop under $1000")
  // Original prices / AI estimates must not matter: inclusion follows the
  // current source price only.
  const groundedDeals = [
    deal("Alpha Gaming Laptop 15", 999.99, {originalPrice: 1449.99}),
    deal("Beta Gaming Laptop 16", 1000, {originalPrice: 999.99}),
    deal("Gamma Gaming Laptop Max", 1449.99, {originalPrice: 999.99}),
    deal("Delta Gaming Laptop", Number.NaN),
  ]
  const aiProducts = [
    product("p-alpha", "Alpha Gaming Laptop 15"),
    product("p-beta", "Beta Gaming Laptop 16"),
    product("p-gamma", "Gamma Gaming Laptop Max"),
    product("p-orphan", "Orphan Laptop With No Offers"),
  ]

  it("filters deals by current price before ranking", () => {
    const kept = filterDealsByBudget(groundedDeals, budget)
    assert.deepEqual(kept.map((d) => d.title), ["Alpha Gaming Laptop 15"])
  })

  it("drops products with no qualifying offer", () => {
    const kept = filterDealsByBudget(groundedDeals, budget)
    const keptProducts = productsWithInBudgetOffers(aiProducts, kept, budget)
    assert.deepEqual(keptProducts.map((p) => p.id), ["p-alpha"])
  })

  it("exactly $1,000 passes when the cap is inclusive", () => {
    const inclusive = parseExplicitBudget("gaming laptop up to $1000")
    const kept = filterDealsByBudget(groundedDeals, inclusive)
    assert.deepEqual(kept.map((d) => d.title), ["Alpha Gaming Laptop 15", "Beta Gaming Laptop 16"])
    const keptProducts = productsWithInBudgetOffers(aiProducts, kept, inclusive)
    assert.deepEqual(keptProducts.map((p) => p.id), ["p-alpha", "p-beta"])
  })
})

describe("fallback path fixtures (raw listings mapped to deals)", () => {
  const rawListings = [
    {title: "Alpha Gaming Laptop 15", price: 999.99, site: "Amazon", url: "https://www.amazon.com/dp/a"},
    {title: "Gamma Gaming Laptop Max", price: 1449.99, site: "Walmart", url: "https://www.walmart.com/ip/g"},
    {title: "Broken Price Laptop", price: Number.POSITIVE_INFINITY, site: "eBay", url: "https://www.ebay.com/itm/b"},
  ]
  const mappedDeals = rawListings.map((r) => deal(r.title, r.price, {merchant: r.site, url: r.url}))

  it("keeps only in-budget source offers", () => {
    const kept = filterDealsByBudget(mappedDeals, parseExplicitBudget("gaming laptop under $1000"))
    assert.deepEqual(kept.map((d) => d.title), ["Alpha Gaming Laptop 15"])
  })

  it("derives no product card for an over-budget listing", () => {
    const kept = filterDealsByBudget(mappedDeals, parseExplicitBudget("gaming laptop up to $1000"))
    const derivedTitles = [...new Map(kept.map((d) => [d.title, d.title])).keys()]
    assert.deepEqual(derivedTitles, ["Alpha Gaming Laptop 15"])
  })

  it("all results filtered out leaves an empty result set", () => {
    const budget = parseExplicitBudget("gaming laptop under $10")
    const kept = filterDealsByBudget(mappedDeals, budget)
    const keptProducts = productsWithInBudgetOffers(
      [product("p-alpha", "Alpha Gaming Laptop 15")],
      kept,
      budget,
    )
    assert.deepEqual(kept, [])
    assert.deepEqual(keptProducts, [])
  })
})

describe("uncapped searches are unchanged", () => {
  it("numeric specs cap nothing and a $1,449.99 offer is kept", () => {
    const budget = parseExplicitBudget("gaming laptop 1500 cheap 16gb")
    assert.equal(budget, null)
    const deals = [deal("Gamma Gaming Laptop Max", 1449.99)]
    assert.deepEqual(filterDealsByBudget(deals, budget), deals)
    const products = [product("p-gamma", "Gamma Gaming Laptop Max")]
    assert.deepEqual(productsWithInBudgetOffers(products, deals, budget), products)
  })
})

describe("budget amount parsing edge cases", () => {
  it("supports the k suffix explicitly (never a $1 cap)", () => {
    assert.deepEqual(parseExplicitBudget("laptop under $1k"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("laptop up to $1.5k"), {amount: 1500, inclusive: true})
    assert.equal(isWithinBudget(999.99, parseExplicitBudget("laptop under $1k")), true)
    assert.equal(isWithinBudget(1000, parseExplicitBudget("laptop under $1k")), false)
  })

  it("rejects malformed amounts and foreign-currency caps", () => {
    assert.equal(parseExplicitBudget("laptop under $1,00"), null)
    assert.equal(parseExplicitBudget("laptop under $1000.999"), null)
    assert.equal(parseExplicitBudget("laptop under $1..000"), null)
    assert.equal(parseExplicitBudget("laptop under $1000 CAD"), null)
    assert.equal(parseExplicitBudget("laptop under CA$1000"), null)
    assert.deepEqual(parseExplicitBudget("laptop under $1000 USD"), {amount: 1000, inclusive: false})
  })
})

describe("space-grouped budget amounts", () => {
  it("reads valid space grouping, including nonbreaking spaces", () => {
    assert.deepEqual(parseExplicitBudget("under $1 000"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1 000.50"), {amount: 1000.5, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1\u00A0000"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1\u00A0000.50, 16 GB RAM"), {
      amount: 1000.5,
      inclusive: false,
    })
    assert.deepEqual(parseExplicitBudget("under $12 345 678"), {amount: 12345678, inclusive: false})
    assert.deepEqual(parseExplicitBudget("up to $1 000"), {amount: 1000, inclusive: true})
  })

  it("rejects malformed grouping instead of reading a $1 cap", () => {
    assert.equal(parseExplicitBudget("under $1 00"), null)
    assert.equal(parseExplicitBudget("under $1 0000"), null)
    assert.equal(parseExplicitBudget("under $10 00"), null)
    assert.equal(parseExplicitBudget("under $1 000 00"), null)
    assert.deepEqual(parseExplicitBudget("under $1 00 or up to $800"), {
      amount: 800,
      inclusive: true,
    })
  })

  it("keeps a complete amount before a following numeric spec", () => {
    assert.deepEqual(parseExplicitBudget("under $1000 16 GB"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $999 16 GB"), {amount: 999, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1 000 16 GB"), {amount: 1000, inclusive: false})
  })
})

describe("verified USD evidence at the source boundary", () => {
  it("uses the strict USD displayed price in integer cents", () => {
    assert.equal(hasVerifiedUsdPrice({price: 999.99, priceText: "$999.99", source: "live"}), true)
    assert.equal(hasVerifiedUsdPrice({price: 999.99, priceText: "US$999.99"}), true)
    assert.equal(verifiedUsdPriceCents({price: 999.99, priceText: "$999.99"}), 99999)
    assert.equal(verifiedUsdPriceCents({price: 999.99, priceText: "$1 000.00"}), 100000)
    // The displayed price is authoritative; the raw number does not veto it.
    assert.equal(verifiedUsdPriceCents({price: 999.999, priceText: "$1,000.00"}), 100000)
    // Currency alone (e.g. inferred from a bare extracted price) is not USD
    // evidence for an individual offer — the price text must prove it.
    assert.equal(hasVerifiedUsdPrice({price: 500, currency: "USD", source: "live"}), false)
    assert.equal(hasVerifiedUsdPrice({price: 500}), false)
    assert.equal(parseUsdPriceText("$1 000.00"), 1000)
  })

  it("rejects unknown, bare-number, foreign, and mock offers", () => {
    assert.equal(hasVerifiedUsdPrice({price: 0, priceText: "See price in cart"}), false)
    assert.equal(hasVerifiedUsdPrice({price: 899, priceText: "899.00"}), false)
    assert.equal(hasVerifiedUsdPrice({price: 899, priceText: "£899.00", currency: "GBP"}), false)
    assert.equal(hasVerifiedUsdPrice({price: 949, priceText: "CA$949.00"}), false)
    assert.equal(hasVerifiedUsdPrice({price: 499, currency: "USD", priceText: "$499.00", source: "mock:amazon"}), false)
    assert.equal(parseUsdPriceText("See price in cart"), null)
  })

  it("normalizes capped listings to the verified display price", () => {
    const listings = [
      {title: "Rounded Up Laptop", price: 999.999, priceText: "$1,000.00", source: "live"},
      {title: "Rounded Down Laptop", price: 999.994, priceText: "$999.99", source: "live"},
    ]
    const under = selectVerifiedBudgetListings(listings, parseExplicitBudget("laptop under $1000"))
    assert.deepEqual(under.map((listing) => [listing.title, listing.price]), [
      ["Rounded Down Laptop", 999.99],
    ])
    const upTo = selectVerifiedBudgetListings(listings, parseExplicitBudget("laptop up to $1000"))
    assert.deepEqual(upTo.map((listing) => [listing.title, listing.price]), [
      ["Rounded Up Laptop", 1000],
      ["Rounded Down Laptop", 999.99],
    ])
  })

  it("leaves uncapped listings untouched", () => {
    const listings = [
      {title: "Unknown Price Laptop", price: 0, priceText: "See price in cart", source: "live"},
      {title: "Mock Laptop", price: 499, currency: "USD", priceText: "$499.00", source: "mock:ebay"},
    ]
    assert.deepEqual(selectVerifiedBudgetListings(listings, null), listings)
  })
})

describe("SerpAPI adapter captures currency evidence", () => {
  it("tags USD/foreign/unknown price text and keeps legacy numeric handling", async () => {
    const prevKey = process.env.SERPAPI_KEY
    const prevFetch = globalThis.fetch
    process.env.SERPAPI_KEY = "test-key"
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        shopping_results: [
          {title: "A Laptop", product_link: "https://www.google.com/x1", price: "$999.99", extracted_price: 999.99, source: "Amazon"},
          {title: "B Laptop", product_link: "https://www.google.com/x2", price: "See price in cart", source: "Amazon"},
          {title: "C Laptop", product_link: "https://www.google.com/x3", price: "£899.00", extracted_price: 899, source: "Currys"},
          {title: "D Laptop", product_link: "https://www.google.com/x4", price: "CA$949.00", extracted_price: 949, source: "Newegg"},
          {title: "E Laptop", product_link: "https://www.google.com/x5", extracted_price: 500, source: "Walmart"},
        ],
      }),
    })
    try {
      const listings = await fetchSerpApi("laptop under $1000", [])
      assert.deepEqual(
        listings.map((l) => [l.title, l.price, l.currency]),
        [
          ["A Laptop", 999.99, "USD"],
          ["B Laptop", 0, undefined],
          ["C Laptop", 899, "GBP"],
          ["D Laptop", 949, "CAD"],
          // Bare extracted_price with no price text: no currency evidence
          // (the gl=us request locale does not prove this offer is USD).
          ["E Laptop", 500, undefined],
        ],
      )
      const eligible = selectVerifiedBudgetListings(listings, parseExplicitBudget("laptop under $1000"))
      assert.deepEqual(eligible.map((l) => l.title), ["A Laptop"])
    } finally {
      globalThis.fetch = prevFetch
      if (prevKey === undefined) delete process.env.SERPAPI_KEY
      else process.env.SERPAPI_KEY = prevKey
    }
  })
})

describe("budget parsing with trailing clauses, punctuation, and currencies", () => {
  it("applies strict caps before trailing clauses and sentence punctuation", () => {
    assert.deepEqual(parseExplicitBudget("Under $1000, 16 GB RAM"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1000."), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1000.00, 16GB"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1,000.50, 16GB"), {amount: 1000.5, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1k, 16GB"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1k."), {amount: 1000, inclusive: false})
  })

  it("does not interpret explicit non-USD caps as USD", () => {
    assert.equal(parseExplicitBudget("under $1000 SAR"), null)
    assert.equal(parseExplicitBudget("under $1000 AED"), null)
    assert.equal(parseExplicitBudget("under $1000 CAD"), null)
    assert.equal(parseExplicitBudget("under $1000, SAR"), null)
    assert.equal(parseExplicitBudget("under $1000 in AED"), null)
    assert.equal(parseExplicitBudget("under $1000 (CAD)"), null)
    assert.equal(parseExplicitBudget("under $1000 euros"), null)
    assert.equal(parseExplicitBudget("under $1000 in €"), null)
    assert.equal(parseExplicitBudget("under $1000 ر.س"), null)
    assert.equal(parseExplicitBudget("under $1 000 د.إ"), null)
    assert.equal(parseExplicitBudget("under $1000 in ر.س"), null)
    assert.deepEqual(parseExplicitBudget("under $1000 SAR or up to $800"), {
      amount: 800,
      inclusive: true,
    })
  })

  it("keeps USD and currency-free trailing words as USD caps", () => {
    assert.deepEqual(parseExplicitBudget("under $1000 USD"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1000USD"), {amount: 1000, inclusive: false})
    assert.deepEqual(parseExplicitBudget("under $1000 for a gaming laptop"), {
      amount: 1000,
      inclusive: false,
    })
    assert.deepEqual(parseExplicitBudget("under $1000 all in"), {amount: 1000, inclusive: false})
  })

  it("rejects malformed amounts without accepting a numeric prefix", () => {
    assert.equal(parseExplicitBudget("under $1,00"), null)
    assert.equal(parseExplicitBudget("under $1000.999"), null)
    assert.equal(parseExplicitBudget("under $1..000"), null)
    assert.equal(parseExplicitBudget("under $1000,000"), null)
    assert.deepEqual(parseExplicitBudget("under $1,00 or up to $800"), {
      amount: 800,
      inclusive: true,
    })
  })
})

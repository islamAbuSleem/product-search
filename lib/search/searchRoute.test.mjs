import assert from "node:assert/strict"
import {statSync} from "node:fs"
import {registerHooks} from "node:module"
import path from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"
import {beforeEach, describe, it, mock} from "node:test"

const root = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))))

function isFile(candidate) {
  try {
    return statSync(candidate).isFile()
  } catch {
    return false
  }
}

// Node's test runner does not know the Next.js `@/` alias or extensionless
// TypeScript imports. Resolve both before loading the real route module.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/") && !specifier.startsWith(".")) {
      return nextResolve(specifier, context)
    }
    if (!context.parentURL) return nextResolve(specifier, context)
    const base = specifier.startsWith("@/")
      ? path.join(root, specifier.slice(2))
      : path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
    for (const candidate of [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      `${base}.js`,
      `${base}.mjs`,
      path.join(base, "index.ts"),
      path.join(base, "index.tsx"),
      path.join(base, "index.js"),
    ]) {
      if (isFile(candidate)) return nextResolve(pathToFileURL(candidate).href, context)
    }
    return nextResolve(specifier, context)
  },
})

const state = {
  listings: [],
  ai: {dealResults: [], productResults: []},
  aiError: null,
  aiCalls: [],
  config: {scope: {sources: []}, instructions: ""},
  saved: [],
  activity: [],
  fetchCalls: [],
}

const URLS = {
  alpha: "https://www.google.com/shopping/alpha",
  beta: "https://www.google.com/shopping/beta",
  gamma: "https://www.google.com/shopping/gamma",
  delta: "https://www.google.com/shopping/delta",
  epsilon: "https://www.google.com/shopping/epsilon",
  zeta: "https://www.google.com/shopping/zeta",
  flux: "https://www.google.com/shopping/flux",
}

function rawListings() {
  return [
    {
      title: "Alpha Laptop",
      price: 999.99,
      originalPrice: 1449.99,
      currency: "USD",
      priceText: "$999.99",
      site: "Amazon",
      url: URLS.alpha,
      source: "live",
    },
    {
      title: "Beta Laptop",
      price: 1000,
      currency: "USD",
      priceText: "$1,000.00",
      site: "Walmart",
      url: URLS.beta,
      source: "live",
    },
    {
      title: "Gamma Laptop",
      price: 1449.99,
      currency: "USD",
      priceText: "$1,449.99",
      site: "Best Buy",
      url: URLS.gamma,
      source: "live",
    },
    {
      title: "Delta Laptop",
      price: 0,
      priceText: "See price in cart",
      site: "eBay",
      url: URLS.delta,
      source: "live",
    },
    {
      title: "Epsilon Laptop",
      price: 899,
      currency: "CAD",
      priceText: "CA$899.00",
      site: "Newegg",
      url: URLS.epsilon,
      source: "live",
    },
    {
      title: "Zeta Laptop",
      price: 499,
      currency: "USD",
      priceText: "$499.00",
      site: "Amazon",
      url: URLS.zeta,
      source: "mock:amazon",
    },
    {
      title: "Flux Laptop",
      price: 750,
      currency: "USD",
      priceText: "$750.00",
      site: "Walmart",
      url: URLS.flux,
      source: "live",
    },
  ]
}

function aiDeal({url, title, price = 1, ...extra}) {
  return {
    id: `ai-${title}`,
    merchant: "AI Store",
    productLabel: title,
    title,
    price,
    description: `${title} description`,
    url,
    ...extra,
  }
}

function aiProduct(id, title) {
  return {id, category: "Computers", title, keyFeatures: [], description: `${title} description`}
}

mock.module("@/lib/search/adapters", {
  exports: {
    fetchAllSources: async (query, scope) => {
      state.fetchCalls.push({query, scope})
      return state.listings
    },
  },
})

mock.module("@/sanity/lib/serverClient", {
  exports: {
    readClient: {fetch: async () => state.config},
  },
})

mock.module("@/sanity/lib/queries/searchConfig", {
  exports: {searchConfigQuery: "searchConfig"},
})

mock.module("@/lib/search/storage", {
  exports: {
    recordSearchResults: async (payload) => {
      state.saved.push(payload)
    },
    recordSearchActivity: async (query) => {
      state.activity.push(query)
    },
  },
})

mock.module("ai", {
  exports: {
    generateObject: async (args) => {
      state.aiCalls.push(args)
      if (state.aiError) throw state.aiError
      return {object: state.ai}
    },
  },
})

mock.module("@openrouter/ai-sdk-provider", {
  exports: {createOpenRouter: () => () => ({})},
})

mock.module("@ai-sdk/openai", {
  exports: {openai: () => ({})},
})

process.env.OPENROUTER_API_KEY = "test-key"
delete process.env.OPENAI_API_KEY

const {POST} = await import("../../app/api/search/route.ts")

async function post(query) {
  const response = await POST(
    new Request("http://localhost/api/search", {
      method: "POST",
      headers: {"content-type": "application/json"},
      body: JSON.stringify({query}),
    }),
  )
  return {response, json: await response.json()}
}

function savedPayload() {
  return JSON.parse(JSON.stringify(state.saved[0]))
}

beforeEach(() => {
  state.listings = []
  state.ai = {dealResults: [], productResults: []}
  state.aiError = null
  state.aiCalls = []
  state.config = {scope: {sources: []}, instructions: ""}
  state.saved = []
  state.activity = []
  state.fetchCalls = []
})

describe("POST /api/search hard budget", () => {
  it("AI success: grounds on source prices, gives the model only verified in-budget offers, and saves what it returns", async () => {
    state.listings = rawListings()
    state.ai = {
      count: 2,
      stores: 2,
      dealResults: [
        aiDeal({url: URLS.alpha, title: "Alpha Laptop", price: 5000}),
        aiDeal({url: URLS.flux, title: "Flux Laptop", price: 1}),
      ],
      productResults: [
        aiProduct("p-alpha", "Alpha Laptop"),
        aiProduct("p-flux", "Flux Laptop"),
        aiProduct("p-gamma", "Gamma Laptop"),
        aiProduct("p-orphan", "Orphan Laptop"),
      ],
      reply: "Here are the AI picks.",
    }

    const {response, json} = await post("gaming laptop under $1000")
    assert.equal(response.status, 200)

    // AI estimates are ignored: the grounded source prices (999.99, 750) win.
    assert.deepEqual(
      json.dealResults.map((deal) => [deal.title, deal.price]).sort(),
      [
        ["Alpha Laptop", 999.99],
        ["Flux Laptop", 750],
      ].sort(),
    )
    assert.deepEqual(json.productResults.map((product) => product.title).sort(), [
      "Alpha Laptop",
      "Flux Laptop",
    ])
    assert.equal(json.count, 4)
    assert.equal(json.stores, 2)
    assert.equal("reply" in json, false)

    // Only the two verified in-budget offers reached the model.
    const aiCall = state.aiCalls[0]
    assert.ok(aiCall)
    assert.ok(aiCall.system.includes(URLS.alpha))
    assert.ok(aiCall.system.includes(URLS.flux))
    for (const excluded of [URLS.beta, URLS.gamma, URLS.delta, URLS.epsilon, URLS.zeta]) {
      assert.equal(aiCall.system.includes(excluded), false, `system leaked ${excluded}`)
      assert.equal(aiCall.prompt.includes(excluded), false, `prompt leaked ${excluded}`)
    }

    assert.equal(state.saved.length, 1)
    assert.deepEqual(savedPayload(), {
      query: "gaming laptop under $1000",
      dealResults: json.dealResults,
      productResults: json.productResults,
    })
    assert.deepEqual(state.activity, ["gaming laptop under $1000"])
  })

  it("inclusive cap: an exactly-$1,000 verified offer survives the real handler", async () => {
    state.listings = rawListings()
    state.ai = {
      count: 1,
      stores: 1,
      dealResults: [aiDeal({url: URLS.beta, title: "Beta Laptop"})],
      productResults: [aiProduct("p-beta", "Beta Laptop")],
      reply: "AI reply",
    }

    const {json} = await post("gaming laptop up to $1000")
    assert.deepEqual(
      json.dealResults.map((deal) => [deal.title, deal.price]),
      [["Beta Laptop", 1000]],
    )
    assert.equal(json.count, 2)
    assert.equal("reply" in json, false)
    assert.deepEqual(savedPayload(), {
      query: "gaming laptop up to $1000",
      dealResults: json.dealResults,
      productResults: json.productResults,
    })
  })

  it("returns and saves the verified display price, not the raw price", async () => {
    state.listings = rawListings().map((listing) => {
      if (listing.title === "Alpha Laptop") return {...listing, price: 999.994}
      if (listing.title === "Beta Laptop") return {...listing, price: 999.999}
      return listing
    })
    state.ai = {
      count: 1,
      stores: 1,
      dealResults: [aiDeal({url: URLS.alpha, title: "Alpha Laptop"})],
      productResults: [aiProduct("p-alpha", "Alpha Laptop")],
      reply: "AI reply",
    }

    const under = await post("gaming laptop under $1000")
    // Alpha's raw 999.994 normalizes to its displayed $999.99.
    assert.deepEqual(
      under.json.dealResults.map((deal) => [deal.title, deal.price]),
      [["Alpha Laptop", 999.99]],
    )
    // Beta's raw 999.999 displays $1,000.00, so it fails the strict cap.
    assert.equal(under.json.dealResults.some((deal) => deal.title === "Beta Laptop"), false)
    assert.deepEqual(savedPayload(), {
      query: "gaming laptop under $1000",
      dealResults: under.json.dealResults,
      productResults: under.json.productResults,
    })

    state.saved = []
    state.ai = {
      count: 1,
      stores: 1,
      dealResults: [aiDeal({url: URLS.beta, title: "Beta Laptop"})],
      productResults: [aiProduct("p-beta", "Beta Laptop")],
      reply: "AI reply",
    }

    const upTo = await post("gaming laptop up to $1000")
    // The same offer passes the inclusive cap and is returned/saved as $1,000.
    assert.deepEqual(
      upTo.json.dealResults.map((deal) => [deal.title, deal.price]),
      [["Beta Laptop", 1000]],
    )
    assert.deepEqual(savedPayload(), {
      query: "gaming laptop up to $1000",
      dealResults: upTo.json.dealResults,
      productResults: upTo.json.productResults,
    })
  })

  it("AI-empty fallback: uses verified in-budget source offers when the model returns nothing eligible", async () => {
    state.listings = rawListings()
    state.ai = {
      count: 0,
      stores: 0,
      dealResults: [],
      productResults: [aiProduct("p-orphan", "Orphan Laptop")],
      reply: "No deals found.",
    }

    const {json} = await post("gaming laptop under $1000")
    assert.deepEqual(json.dealResults.map((deal) => [deal.title, deal.price]), [
      ["Alpha Laptop", 999.99],
      ["Flux Laptop", 750],
    ])
    assert.deepEqual(json.productResults.map((product) => product.title), [
      "Alpha Laptop",
      "Flux Laptop",
    ])
    assert.equal(json.count, 4)
    assert.equal("reply" in json, false)
    assert.equal(state.aiCalls.length, 1)
    assert.equal(state.aiCalls[0].system.includes(URLS.gamma), false)
    assert.deepEqual(savedPayload(), {
      query: "gaming laptop under $1000",
      dealResults: json.dealResults,
      productResults: json.productResults,
    })
  })

  it("all offers filtered out: returns and saves the empty state without calling the model", async () => {
    state.listings = rawListings().filter(
      (listing) => listing.title !== "Alpha Laptop" && listing.title !== "Flux Laptop",
    )
    state.ai = {
      count: 1,
      stores: 1,
      dealResults: [aiDeal({url: URLS.alpha, title: "Alpha Laptop"})],
      productResults: [aiProduct("p-alpha", "Alpha Laptop")],
      reply: "Should not be used.",
    }

    const {response, json} = await post("gaming laptop under $1000")
    assert.equal(response.status, 200)
    assert.deepEqual(json, {count: 0, stores: 0, dealResults: [], productResults: []})
    assert.equal(state.aiCalls.length, 0)
    assert.deepEqual(savedPayload(), {
      query: "gaming laptop under $1000",
      dealResults: [],
      productResults: [],
    })
  })

  it("uncapped search is unchanged: mock and unknown-price offers stay, and the AI reply is kept", async () => {
    state.listings = rawListings()
    state.ai = {
      count: 3,
      stores: 2,
      dealResults: [
        aiDeal({url: URLS.alpha, title: "Alpha Laptop", price: 5000}),
        aiDeal({url: URLS.delta, title: "Delta Laptop", price: 123}),
        aiDeal({url: URLS.zeta, title: "Zeta Laptop", price: 1}),
      ],
      productResults: [
        aiProduct("p-alpha", "Alpha Laptop"),
        aiProduct("p-delta", "Delta Laptop"),
        aiProduct("p-zeta", "Zeta Laptop"),
      ],
      reply: "Uncapped AI reply",
    }

    const {json} = await post("gaming laptop 1500 cheap")
    assert.deepEqual(json.dealResults.map((deal) => [deal.title, deal.price]).sort(), [
      ["Alpha Laptop", 999.99],
      ["Delta Laptop", 0],
      ["Zeta Laptop", 499],
    ].sort())
    assert.equal(json.reply, "Uncapped AI reply")
    assert.equal(json.count, 6)
    assert.deepEqual(savedPayload(), {
      query: "gaming laptop 1500 cheap",
      dealResults: json.dealResults,
      productResults: json.productResults,
    })

    // Uncapped snippets still come from the raw listing set.
    assert.ok(state.aiCalls[0].system.includes(URLS.delta))
    assert.ok(state.aiCalls[0].system.includes(URLS.gamma))
  })
})

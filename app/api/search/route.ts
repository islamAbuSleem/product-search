import {createOpenRouter} from "@openrouter/ai-sdk-provider"
import {openai} from "@ai-sdk/openai"
import {generateObject} from "ai"
import {z} from "zod"

import {
  filterDealsByBudget,
  parseExplicitBudget,
  productsWithInBudgetOffers,
  selectVerifiedBudgetListings,
  type ExplicitBudget,
} from "@/lib/search/budget"
import {readClient} from "@/sanity/lib/serverClient"
import {searchConfigQuery} from "@/sanity/lib/queries/searchConfig"
import {fetchAllSources} from "@/lib/search/adapters"
import {dedupeDeals, dedupeProducts, normalizeTitle, titlesMatch} from "@/lib/search/dedupe"
import {dealIdForListing, productIdForTitle} from "@/lib/search/ids"
import {rankDeals, rankProducts} from "@/lib/search/ranking"
import {SearchResponseSchema, type DealResult, type ProductResult} from "@/lib/search/schema"
import {SYSTEM_PROMPT} from "@/lib/search/systemPrompt"
import {recordSearchActivity, recordSearchResults} from "@/lib/search/storage"

export const runtime = "nodejs"

const BodySchema = z.object({
  query: z.string().trim().min(2).max(200),
})

function toSnippet(title: string, price: number, site: string, url: string): string {
  return `${title} — ${site} — $${price} — ${url}`.slice(0, 200)
}

type ResultInput = {
  query: string
  dealResults: DealResult[]
  productResults: ProductResult[]
  reply?: string
  budget?: ExplicitBudget | null
}

/**
 * Dedupe, assign content-derived ids used by the detail pages, persist every
 * result, and only then let the route respond.
 */
async function finalizeResults(input: ResultInput) {
  const budget = input.budget ?? null
  let productResults = dedupeProducts(input.productResults).map((product) => ({
    ...product,
    id: productIdForTitle(product.title),
  }))
  const productIdByTitle = new Map(productResults.map((product) => [normalizeTitle(product.title), product.id]))
  const findProductId = (title: string) =>
    productIdByTitle.get(normalizeTitle(title)) ??
    productResults.find((product) => titlesMatch(product.title, title))?.id

  // Enforce the explicit budget on the final response, before counts and
  // persistence: rejected offers are never stored as results of this search.
  const dealResults = dedupeDeals(filterDealsByBudget(input.dealResults, budget)).map((deal) => ({
    ...deal,
    id: dealIdForListing(deal.title, deal.merchant),
    productId: findProductId(deal.title),
  }))

  if (budget) {
    const linkedProductIds = new Set(
      dealResults.map((deal) => deal.productId).filter((id): id is string => Boolean(id)),
    )
    productResults = productResults.filter((product) => linkedProductIds.has(product.id))
  }

  const response = {
    count: dealResults.length + productResults.length,
    stores: new Set(dealResults.map((deal) => deal.merchant)).size,
    dealResults,
    productResults,
    // Capped searches never expose the model's free-text reply; it is not
    // derived from the verified result set.
    ...(budget || !input.reply ? {} : {reply: input.reply}),
  }

  const validated = SearchResponseSchema.parse(response)

  await Promise.all([
    recordSearchResults({
      query: input.query,
      dealResults: validated.dealResults,
      productResults: validated.productResults,
    }),
    recordSearchActivity(input.query),
  ])

  return validated
}

export async function POST(request: Request) {
  const json = await request.json().catch(() => null)
  const parsed = BodySchema.safeParse(json)
  if (!parsed.success) {
    return Response.json({error: "Invalid query", details: parsed.error.flatten()}, {status: 400})
  }
  const {query} = parsed.data
  const budget = parseExplicitBudget(query)

  let searchConfig: {scope?: {sources?: string[]; categories?: string[]}; instructions?: string} | null = null
  try {
    searchConfig = await readClient.fetch(searchConfigQuery)
  } catch {
    searchConfig = null
  }

  const scopeSources: string[] = searchConfig?.scope?.sources ?? []
  const instructions: string = searchConfig?.instructions ?? ""

  const rawListings = await fetchAllSources(query, scopeSources)
  // Source boundary for capped searches: only real offers with a verified USD
  // display price are eligible, and each is normalized to that displayed price
  // (in cents) before comparison. Both paths below build only from these.
  // Uncapped: unchanged.
  const eligibleListings = selectVerifiedBudgetListings(rawListings, budget)

  // Capped searches give the model only the verified in-budget offers. If
  // none exist, skip the model entirely and let the deterministic path return
  // the empty state.
  const promptListings = budget ? eligibleListings : rawListings
  const snippets = promptListings.slice(0, 5).map((r) => toSnippet(r.title, r.price, r.site, r.url))

  const fullPrompt = `${SYSTEM_PROMPT}

## Search config
Scope sources: ${scopeSources.join(", ") || "all"}
Instructions: ${instructions || "(none)"}

## Live source snippets (trimmed, at most 5)
${snippets.join("\n") || "(no live snippets — use exact query match only)"}

## User query
${query}

Rank by specificity and return JSON.`

  let llmData: z.infer<typeof SearchResponseSchema> | null = null

  const openRouterKey = process.env.OPENROUTER_API_KEY
  const openRouterModel = process.env.OPENROUTER_MODEL ?? "meta-llama/llama-3.1-8b:free"
  const modelHasInput = !budget || eligibleListings.length > 0

  if (modelHasInput && openRouterKey) {
    try {
      const openrouter = createOpenRouter({apiKey: openRouterKey})
      const {object} = await generateObject({
        model: openrouter(openRouterModel),
        system: fullPrompt,
        prompt: `Query: ${query}. Sources:\n${snippets.join("\n")}`,
        schema: SearchResponseSchema,
      })
      llmData = object
    } catch {
      llmData = null
    }
  } else if (modelHasInput && process.env.OPENAI_API_KEY) {
    try {
      const {object} = await generateObject({
        model: openai("gpt-4o-mini"),
        system: fullPrompt,
        prompt: `Query: ${query}. Sources:\n${snippets.join("\n")}`,
        schema: SearchResponseSchema,
      })
      llmData = object
    } catch {
      llmData = null
    }
  }

  if (llmData) {
    const validated = SearchResponseSchema.safeParse(llmData)
    if (validated.success) {
      const urlMap = new Map(eligibleListings.map((r) => [r.url, r]))
      const groundedDeals = validated.data.dealResults.map((d) => {
        const raw = urlMap.get(d.url)
        if (!raw) return null
        return {
          ...d,
          title: raw.title,
          price: raw.price,
          originalPrice: raw.originalPrice,
          thumbnail: raw.thumbnail,
          merchant: raw.site,
          productLabel: raw.title,
          description: raw.description ?? d.description,
          matchedPrice: raw.price,
          url: raw.url,
          directUrl: raw.directUrl,
          immersiveToken: raw.immersiveToken,
        }
      })
      if (groundedDeals.every(Boolean)) {
        // Grounded deals carry the verified displayed price (never the AI's
        // estimate or the original price), so budget-filter on that price
        // before ranking; finalizeResults re-enforces it before persisting.
        const withinBudgetDeals = filterDealsByBudget(groundedDeals as DealResult[], budget)
        // If the AI path yields no qualifying deals but verified in-budget
        // source offers exist, fall through to the deterministic fallback.
        if (!budget || withinBudgetDeals.length > 0 || eligibleListings.length === 0) {
          const withinBudgetProducts = productsWithInBudgetOffers(
            validated.data.productResults,
            withinBudgetDeals,
            budget,
          )
          const finalized = await finalizeResults({
            query,
            budget,
            dealResults: rankDeals(withinBudgetDeals, query),
            productResults: rankProducts(withinBudgetProducts, query),
            // The model's prose is only allowed when no explicit cap applies.
            reply: budget ? undefined : validated.data.reply,
          })
          return Response.json(finalized)
        }
      }
    }
  }

  const mappedDeals = eligibleListings.map((r) => ({
    id: dealIdForListing(r.title, r.site),
    merchant: r.site,
    productLabel: r.title,
    title: r.title,
    thumbnail: r.thumbnail,
    price: r.price,
    originalPrice: r.originalPrice,
    discountAmount:
      r.originalPrice && r.originalPrice > r.price
        ? `${Math.round(((r.originalPrice - r.price) / r.originalPrice) * 100)}% OFF`
        : undefined,
    description: (r.description ?? r.title).slice(0, 200),
    url: r.url,
    directUrl: r.directUrl,
    immersiveToken: r.immersiveToken,
    matchedPrice: r.price,
  }))
  const dealResults = rankDeals(filterDealsByBudget(mappedDeals, budget), query)

  const productMap = new Map<string, (typeof dealResults)[number]>()
  for (const d of dealResults) {
    if (!productMap.has(d.title)) productMap.set(d.title, d)
  }
  const productResults = rankProducts(
    Array.from(productMap.values()).map((d) => ({
      id: productIdForTitle(d.title),
      category: "General",
      title: d.title,
      keyFeatures: [d.description.slice(0, 80)],
      description: d.description.slice(0, 300),
      thumbnail: d.thumbnail,
    })),
    query,
  )

  const finalized = await finalizeResults({query, budget, dealResults, productResults})
  return Response.json(finalized)
}

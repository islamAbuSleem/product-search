/**
 * Explicit USD budget caps parsed from the query, e.g. "under $1,000" (strict)
 * or "up to $1000" (inclusive). A keyword plus a `$` amount is required, so
 * specs, model numbers, and words like "cheap" never imply a cap, and no
 * currency conversion is attempted.
 */
export type ExplicitBudget = {
  amount: number
  inclusive: boolean
}

const BUDGET_KEYWORD =
  /\b(under|below|up\s+to|max(?:imum)?|at\s+most)\s*\$\s*/gi

const INCLUSIVE_KEYWORDS = new Set(["up to", "max", "maximum", "at most"])

/**
 * A well-formed amount at the start of the remaining query text. The match is
 * only a candidate: the boundary checks below reject a numeric prefix of a
 * malformed amount such as "$1,00", "$1000.999", or "$1..000". A sentence
 * period or comma separator is allowed after the amount. Thousands may be
 * grouped with commas or a space character ("$1 000"), including no-break
 * and thin spaces.
 */
const AMOUNT_AT_START =
  /^((?:\d{1,3}(?:,\d{3})+|\d{1,3}(?:[ \u00A0\u2009\u202F]\d{3})+|\d+)(?:\.\d{1,2})?)(?:\s*(k)(?![A-Za-z]))?/i

const SPACE_GROUPING = /[ \u00A0\u2009\u202F]/

// A short number after a budget may be a separate spec ("$999 16 GB") rather
// than an attempted thousands group ("$1 00"). Only known unit words make
// that separation trustworthy.
const TRAILING_SPEC_UNIT =
  /^[-\s]?(?:gb|tb|mb|kb|ram|ssd|hdd|nvme|ghz|mhz|hz|fps|inch(?:es)?|cm|mm|mp|mah|wh|watts?|cores?|threads?)\b/i

// ISO 4217 codes that are safe currency evidence in any case. Codes that are
// also ordinary English words (ALL, TOP, MAD, PEN, ...) are omitted so
// "under $1000 all in" or "under $1000 top laptops" still applies the cap.
const CURRENCY_CODES_AFTER_AMOUNT =
  "AED AFN AMD AOA ARS AUD AZN BBD BDT BGN BHD BIF BMD BND BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY CRC CVE CZK DJF DKK DZD EGP ERN ETB EUR FJD FKP GBP GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SRD SSP STN SVC SYP SZL THB TJS TMT TND TTD TWD TZS UAH UGX UYU UZS VED VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWL".split(
    " ",
  )

const FOREIGN_CODE_AFTER_AMOUNT = new RegExp(
  `^(?:${CURRENCY_CODES_AFTER_AMOUNT.join("|")})\\b`,
  "i",
)

// Ambiguous codes are currency only when written as an uppercase code, so
// "under $1000 try these" remains an uncapped phrase but "under $1000 TRY"
// is not read as a USD cap.
const FOREIGN_AMBIGUOUS_CODE_AFTER_AMOUNT = /^(?:TRY|MAD|PEN|BOB|GEL|SOS|ANG|DOP|BAM|COP|CUP)\b/

const FOREIGN_NAME_AFTER_AMOUNT =
  /^(?:euros?|pounds?|riyals?|dirhams?|yen|francs?|won|rupees?|pesos?|reais|rand|kron(?:a|or)|zloty|lira|shekels?|baht|ringgit|dong|hryvnia|canadian|australian|singapore(?:an)?|hong\s+kong|new\s+zealand)\b/i

const FOREIGN_SYMBOL_AFTER_AMOUNT =
  /^(?:[£€₹¥₩₽₺₴₪₫฿₱₦₡]|ر\.?\s?س(?![\u0621-\u064A])|د\.?\s?إ(?![\u0621-\u064A])|R\$|C\$|CA\$|A\$|AU\$|NZ\$|HK\$|S\$|SG\$|MX\$)/i

/**
 * Rejects a cap written in another currency ("under $1000 SAR", "under $1000
 * AED", "under $1000 CAD", "under $1000 euros", "under $1000 in €", "under
 * $1000 ر.س"). No conversion is attempted; the cap is simply not a USD cap.
 */
function hasForeignCurrencyAfter(text: string): boolean {
  const rest = text.replace(/^[\s.,;:!?()\[\]{}"']*/, "")
  const withoutIn = rest.replace(/^in\s+/i, "")
  return (
    FOREIGN_CODE_AFTER_AMOUNT.test(withoutIn) ||
    FOREIGN_AMBIGUOUS_CODE_AFTER_AMOUNT.test(withoutIn) ||
    FOREIGN_NAME_AFTER_AMOUNT.test(withoutIn) ||
    FOREIGN_SYMBOL_AFTER_AMOUNT.test(withoutIn)
  )
}

/**
 * Rejects a whitespace-separated digit run that continues a malformed
 * thousands group ("$1 00", "$1 000 00") instead of letting it fall back to
 * a $1 cap. A complete amount of four or more digits is unambiguous
 * ("$1000 16 GB"), and a short run followed by a known spec unit is a new
 * clause ("$999 16 GB").
 */
function hasMalformedGrouping(amountText: string, next: string): boolean {
  const followup = /^\s+(\d+)/.exec(next)
  if (!followup) return false
  const digits = followup[1]
  const after = next.slice(followup[0].length).trimStart()
  const hasSpaceGroup = SPACE_GROUPING.test(amountText)
  const integerDigits = amountText.split(".")[0].replace(/[,\s]/g, "")
  if (!hasSpaceGroup && integerDigits.length >= 4) return false
  // A continued group starting with zero ("00", "0000") is never a spec.
  if (digits.startsWith("0")) return true
  if (digits.length === 3) return false
  return !TRAILING_SPEC_UNIT.test(after)
}

function toBudgetAmount(raw: string, k: string | undefined): number | null {
  const rawAmount = Number(raw.replace(/[,\s]/g, "")) * (k ? 1000 : 1)
  const amount = Math.round(rawAmount * 100) / 100
  return Number.isFinite(amount) && amount >= 0 ? amount : null
}

function parseAmountAtStart(text: string): {amount: number; length: number} | null {
  const match = AMOUNT_AT_START.exec(text)
  if (!match) return null
  const next = text.slice(match[0].length)
  // "under $1000USD" is still an explicit USD cap; consume the adjacent code
  // before the malformed-amount boundary checks.
  const usdSuffix = /^USD\b/i.exec(next)
  if (usdSuffix) {
    const amount = toBudgetAmount(match[1], match[2])
    if (amount === null) return null
    return {amount, length: match[0].length + usdSuffix[0].length}
  }
  // A digit or letter immediately after the amount means we matched a prefix
  // of a malformed amount; decimal punctuation followed by another digit or
  // punctuation is malformed too. A sentence period or comma separator is
  // fine ("under $1000.", "under $1000, 16 GB RAM").
  if (/^[A-Za-z0-9]/.test(next) || /^[.,][.,\d]/.test(next)) return null
  if (hasMalformedGrouping(match[1], next)) return null
  const amount = toBudgetAmount(match[1], match[2])
  if (amount === null) return null
  return {amount, length: match[0].length}
}

export function parseExplicitBudget(query: string): ExplicitBudget | null {
  let best: ExplicitBudget | null = null
  for (const match of query.matchAll(BUDGET_KEYWORD)) {
    const keyword = match[1].toLowerCase().replace(/\s+/g, " ")
    const amountStart = (match.index ?? 0) + match[0].length
    const parsed = parseAmountAtStart(query.slice(amountStart))
    if (!parsed) continue
    if (hasForeignCurrencyAfter(query.slice(amountStart + parsed.length))) continue
    const candidate: ExplicitBudget = {amount: parsed.amount, inclusive: INCLUSIVE_KEYWORDS.has(keyword)}
    // With several caps, the most restrictive one wins; a strict cap beats an
    // inclusive cap at the same amount.
    if (
      !best ||
      candidate.amount < best.amount ||
      (candidate.amount === best.amount && best.inclusive && !candidate.inclusive)
    ) {
      best = candidate
    }
  }
  return best
}

/**
 * Whether a current offer price satisfies the budget. Comparisons use integer
 * cents so a displayed "$1,000.00" is exactly the $1,000 boundary. Uncapped
 * searches keep every price (unchanged behavior); capped searches reject
 * missing, invalid, or out-of-budget prices.
 */
export function isWithinBudget(price: unknown, budget: ExplicitBudget | null): boolean {
  if (!budget) return true
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) return false
  const cents = Math.round(price * 100)
  const limitCents = Math.round(budget.amount * 100)
  return budget.inclusive ? cents <= limitCents : cents < limitCents
}

export function filterDealsByBudget<T extends {price: number}>(deals: T[], budget: ExplicitBudget | null): T[] {
  if (!budget) return deals
  return deals.filter((deal) => isWithinBudget(deal.price, budget))
}

/** Strictly parses a source price text like "$1,449.99", "US$999", or "$1 000" as USD. */
export function parseUsdPriceText(text: unknown): number | null {
  if (typeof text !== "string") return null
  const match =
    /^\s*(?:US\$\s*|\$\s*)((?:\d{1,3}(?:,\d{3})+|\d{1,3}(?:[ \u00A0\u2009\u202F]\d{3})+|\d+)(?:\.\d{1,2})?)\s*$/.exec(
      text,
    )
  if (!match) return null
  const amount = Number(match[1].replace(/[,\s]/g, ""))
  return Number.isFinite(amount) && amount >= 0 ? amount : null
}

function parseUsdPriceCents(text: unknown): number | null {
  const amount = parseUsdPriceText(text)
  if (amount === null) return null
  return Math.round(amount * 100)
}

export type BudgetVerifiableOffer = {
  price: unknown
  currency?: unknown
  priceText?: unknown
  source?: unknown
}

/**
 * The source's verified displayed price in integer cents, or null when the
 * source did not supply a strict USD price text. The displayed price is
 * authoritative: a bare extracted number is not evidence — a search-locale
 * setting (e.g. gl=us) is not proof of an individual offer's currency — so
 * currency-only offers fail, as do unknown prices ("See price in cart" must
 * never become $0), ambiguous/foreign currency, and mocks. An explicit
 * non-USD currency field also fails.
 */
export function verifiedUsdPriceCents(offer: BudgetVerifiableOffer): number | null {
  if (typeof offer.source === "string" && offer.source.startsWith("mock")) return null
  if (typeof offer.currency === "string" && offer.currency.trim()) {
    if (offer.currency.trim().toUpperCase() !== "USD") return null
  }
  const priceText = typeof offer.priceText === "string" && offer.priceText.trim() ? offer.priceText : undefined
  if (priceText === undefined) return null
  return parseUsdPriceCents(priceText)
}

export function hasVerifiedUsdPrice(offer: BudgetVerifiableOffer): boolean {
  return verifiedUsdPriceCents(offer) !== null
}

/**
 * Source-boundary filter for capped searches: only real offers with a
 * verified USD display price survive, and each is normalized to the displayed
 * price (in cents) before the budget comparison. That same normalized price
 * is what the route returns and saves. Uncapped searches return listings
 * unchanged.
 */
export function selectVerifiedBudgetListings<T extends BudgetVerifiableOffer & {price: number}>(
  listings: T[],
  budget: ExplicitBudget | null,
): T[] {
  if (!budget) return listings
  const normalized: T[] = []
  for (const listing of listings) {
    const cents = verifiedUsdPriceCents(listing)
    if (cents === null) continue
    const price = cents / 100
    if (!isWithinBudget(price, budget)) continue
    normalized.push({...listing, price})
  }
  return normalized
}

function normalizeBudgetTitle(title: string): string {
  return title.toLowerCase().trim().replace(/\s+/g, " ")
}

// Mirrors titlesMatch in ./dedupe (kept local so this module stays
// dependency-free and runnable under node:test without path aliases).
function budgetTitlesMatch(a: string, b: string): boolean {
  const first = normalizeBudgetTitle(a)
  const second = normalizeBudgetTitle(b)
  if (first === second) return true
  if (first.length < 6 || second.length < 6) return false
  return first.includes(second) || second.includes(first)
}

/**
 * On capped searches, a product card may only appear when a verified
 * in-budget offer links to it (by product id or title match, mirroring the
 * linking in the search route's finalize step). Uncapped: unchanged.
 */
export function productsWithInBudgetOffers<
  P extends {id: string; title: string},
  D extends {title: string; price: number; productId?: string},
>(products: P[], deals: D[], budget: ExplicitBudget | null): P[] {
  if (!budget) return products
  const qualifying = filterDealsByBudget(deals, budget)
  return products.filter((product) =>
    qualifying.some(
      (deal) => deal.productId === product.id || budgetTitlesMatch(deal.title, product.title),
    ),
  )
}

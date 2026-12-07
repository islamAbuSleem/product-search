/**
 * Server-only environment checks.
 *
 * This helper never logs a key value. It only reports whether Clerk is still
 * configured with development keys, so a production deploy fails loudly in the
 * logs instead of silently using a dev instance.
 */

const TEST_PUBLISHABLE_PREFIX = "pk_test_"
const TEST_SECRET_PREFIX = "sk_test_"

let reported = false

export function reportClerkKeyMode(env: NodeJS.ProcessEnv = process.env): void {
  if (reported || env.NODE_ENV !== "production") return
  reported = true

  const publishableKey = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? ""
  const secretKey = env.CLERK_SECRET_KEY ?? ""

  if (publishableKey.startsWith(TEST_PUBLISHABLE_PREFIX)) {
    console.error(
      "[env] Clerk is using a development publishable key (pk_test_...). " +
        "Set NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY to the pk_live_ key from your Clerk production instance.",
    )
  }

  if (secretKey.startsWith(TEST_SECRET_PREFIX)) {
    console.error(
      "[env] Clerk is using a development secret key (sk_test_...). " +
        "Set CLERK_SECRET_KEY to the sk_live_ key from your Clerk production instance.",
    )
  }
}

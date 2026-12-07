import { bindings, defineConfig, defineWorker, type TextBinding } from "cf/config";

/**
 * "Product Search & Mining" on Cloudflare Workers.
 *
 *   npm run build:vinext  -> builds the Workers bundle
 *   npx cf deploy         -> publishes it
 *
 * The app is edge-native: Sanity for content, Clerk for auth, and API routes
 * that call OpenRouter and SerpAPI directly. Nothing here needs a Node
 * runtime.
 *
 * The `NEXT_PUBLIC_*` values are inlined into the bundle at build time, so
 * they must be present in the environment when the build runs. Everything
 * else is a runtime secret, uploaded with `cf deploy --secrets-file`.
 */

const text = (name: string, fallback = ""): TextBinding<string> => ({
  type: "text",
  value: process.env[name] ?? fallback,
});

export default defineConfig({
  worker: defineWorker({
    name: "product-search",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-10-19",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      OPENROUTER_MODEL: text("OPENROUTER_MODEL"),
      DEALS_KV: bindings.kv(),
      ASSETS: bindings.assets(),
    },
  }),
});

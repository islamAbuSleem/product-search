declare module "cloudflare:workers" {
  interface KVNamespaceLike {
    get(key: string): Promise<string | null>
    put(key: string, value: string, options?: {expirationTtl?: number}): Promise<void>
  }

  export const env: {
    DEALS_KV?: KVNamespaceLike
  }
}

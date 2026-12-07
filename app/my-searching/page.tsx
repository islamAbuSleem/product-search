import {auth} from "@clerk/nextjs/server"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {EmptyState} from "@/components/EmptyState"
import {SearchChips} from "@/components/SearchChips"
import {serverClient} from "@/sanity/lib/serverClient"
import {getStoredProduct, type StoredProduct} from "@/lib/search/storage"
import {Icon} from "@/components/ui/icon"
import Link from "next/link"

export const dynamic = "force-dynamic"

type SavedSearch = {query?: string; savedAt?: string}
type TrackedDoc = {savedSearches?: SavedSearch[]; followedProductIds?: string[]} | null

export default async function MySearchingPage() {
  const {userId} = await auth()
  const docId = `trackedSearch.${userId}`
  const doc = (await serverClient.fetch(`*[_id == $id][0]{savedSearches, followedProductIds}`, {id: docId})) as TrackedDoc

  const saved = (doc?.savedSearches ?? [])
    .map((s) => s.query)
    .filter((q): q is string => typeof q === "string" && q.length > 0)
  const followed = (doc?.followedProductIds ?? []).filter((id): id is string => typeof id === "string" && id.length > 0)
  const products = (
    await Promise.all(followed.map(async (id) => ({id, stored: await getStoredProduct(id)})))
  ).filter((item): item is {id: string; stored: StoredProduct} => item.stored !== null)

  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section>
          <p className="text-label-md text-secondary mb-1">Personal workspace</p>
          <h1 className="text-headline-lg text-on-surface mb-lg">My Searching</h1>

          <div className="mb-xl">
            <h2 className="text-title-lg text-on-surface mb-md flex items-center gap-2">
              <Icon name="bookmark" size={18} className="text-primary" />
              Saved searches
            </h2>
            {saved.length === 0 ? (
              <EmptyState
                title="No saved searches yet"
                description="Save a search from the home page to revisit it later."
                actionLabel="Run a search"
                actionHref="/"
                iconName="search"
              />
            ) : (
              <SearchChips queries={saved} />
            )}
          </div>

          <div>
            <h2 className="text-title-lg text-on-surface mb-md flex items-center gap-2">
              <Icon name="notifications" size={18} className="text-primary" />
              Followed products
            </h2>
            {products.length === 0 ? (
              <EmptyState
                title="Not following any products"
                description="Click Follow on a product card to track it here."
                actionLabel="Browse products"
                actionHref="/"
                iconName="add"
              />
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-md">
                {products.map(({id, stored}) => (
                  <li key={id}>
                    <Link
                      href={`/products/${id}`}
                      className="block bg-surface-container-lowest border border-outline-variant rounded-lg p-md hover:border-primary transition-colors"
                    >
                      <p className="text-label-sm text-secondary mb-1">{stored.product.category}</p>
                      <p className="text-title-md text-on-surface mb-1">{stored.product.title}</p>
                      <p className="text-body-md text-on-surface-variant line-clamp-2">{stored.product.description}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

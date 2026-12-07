import Link from "next/link"
import {TopNav} from "@/components/layout/top-nav"
import {Footer} from "@/components/layout/footer"
import {PageShell} from "@/components/layout/page-shell"
import {Button} from "@/components/ui/button"

export default function NotFound() {
  return (
    <>
      <TopNav />
      <PageShell className="space-y-xl">
        <section className="text-center py-xl">
          <p className="text-label-md text-secondary mb-1">404</p>
          <h1 className="text-headline-lg text-on-surface mb-md">Page not found</h1>
          <p className="text-body-lg text-on-surface-variant mb-lg">
            The page or merchant you’re looking for doesn’t exist.
          </p>
          <Link href="/">
            <Button variant="primary">Back to search</Button>
          </Link>
        </section>
      </PageShell>
      <Footer />
    </>
  )
}

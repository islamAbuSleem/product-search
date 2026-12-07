import Link from "next/link";
import { Icon } from "../ui/icon";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-surface-container-low w-full mt-auto border-t border-outline-variant">
      <div className="grid grid-cols-1 md:grid-cols-3 items-start gap-lg py-xl px-margin-mobile md:px-margin-desktop max-w-max-width mx-auto w-full">
        <div className="text-center md:text-left">
          <div className="text-title-md font-bold text-on-surface flex items-center justify-center md:justify-start gap-2">
            <Icon name="hub" className="text-primary" />
            Product Mining
          </div>
          <p className="text-label-md text-secondary mt-1">Compare stores. Find the lowest price.</p>
        </div>

        <nav
          aria-label="Footer"
          className="flex flex-wrap justify-center gap-x-md gap-y-sm text-label-md text-secondary"
        >
          <Link href="/analytics" className="hover:text-primary transition-colors">
            Analytics
          </Link>
          <Link href="/terms" className="hover:text-primary transition-colors">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-primary transition-colors">
            Privacy
          </Link>
          {supportEmail ? (
            <a href={`mailto:${supportEmail}`} className="hover:text-primary transition-colors">
              Support
            </a>
          ) : null}
        </nav>

        <div className="text-secondary text-label-md text-center md:text-right">
          © {year} Product Mining
        </div>
      </div>
    </footer>
  );
}

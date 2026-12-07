import Link from "next/link";
import { Icon } from "../ui/icon";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-surface-container-low w-full mt-auto border-t border-outline-variant">
      <div className="flex flex-col md:flex-row justify-between items-center py-xl px-margin-mobile md:px-margin-desktop max-w-max-width mx-auto w-full gap-md md:gap-xl">
        <div className="text-title-md font-bold text-on-surface flex items-center gap-2">
          <Icon name="hub" />
          Product Mining
        </div>
        <div className="flex flex-wrap justify-center gap-md text-secondary text-label-md">
          <Link href="/analytics" className="hover:underline hover:text-primary transition-all duration-150">
            Analytics
          </Link>
          <Link href="/terms" className="hover:underline hover:text-primary transition-all duration-150">
            Terms
          </Link>
          <Link href="/privacy" className="hover:underline hover:text-primary transition-all duration-150">
            Privacy
          </Link>
          {supportEmail ? (
            <a
              href={`mailto:${supportEmail}`}
              className="hover:underline hover:text-primary transition-all duration-150"
            >
              Support
            </a>
          ) : null}
        </div>
        <div className="text-secondary text-label-md text-center md:text-right">
          © {year} Product Mining. Professional Grade Market Intelligence.
        </div>
      </div>
    </footer>
  );
}

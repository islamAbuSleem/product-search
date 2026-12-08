"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLinksProps = {
  items: ReadonlyArray<{ label: string; href: string }>;
};

export function NavLinks({ items }: NavLinksProps) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex min-h-10 items-center font-body-md transition-all duration-200 rounded-full px-3 py-1.5 ${
              active
                ? "bg-primary-fixed text-primary"
                : "text-on-surface-variant hover:text-primary hover:bg-surface-container-low"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

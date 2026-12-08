"use client";

import { useState } from "react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { NavLinks } from "./nav-links";
import { ThemeToggle } from "../theme-toggle";
import { Icon } from "../ui/icon";

type MobileMenuProps = {
  items: ReadonlyArray<{ label: string; href: string }>;
};

export function MobileMenu({ items }: MobileMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-10 w-10 items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors rounded-sm"
      >
        <Icon name={open ? "close" : "menu"} />
      </button>

      {open ? (
        <div
          id="mobile-menu"
          className="absolute left-0 right-0 top-full z-50 bg-surface-container-lowest border-b border-outline-variant shadow-lg"
        >
          <nav
            className="flex flex-col gap-sm px-margin-mobile py-md"
            aria-label="Mobile navigation"
            onClick={() => setOpen(false)}
          >
            <NavLinks items={items} />
          </nav>
          <div className="flex items-center justify-between px-margin-mobile pt-md">
            <span className="text-label-md text-secondary">Theme</span>
            <ThemeToggle />
          </div>
          <div
            className="flex items-center gap-md px-margin-mobile py-md border-t border-outline-variant"
            onClick={() => setOpen(false)}
          >
            <Show when="signed-out">
              <SignInButton>
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center text-label-md text-on-surface-variant hover:text-primary hover:bg-surface-container-low px-3 py-1.5 rounded-sm transition-colors"
                >
                  Sign in
                </button>
              </SignInButton>
              <SignUpButton>
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center bg-primary-gradient text-on-primary text-label-md px-4 py-1.5 rounded-sm hover:opacity-90 shadow-card transition-opacity"
                >
                  Sign up
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <UserButton />
            </Show>
          </div>
        </div>
      ) : null}
    </div>
  );
}

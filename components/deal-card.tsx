"use client";

import Link from "next/link";
import { GlassCard } from "./ui/card";
import { Badge } from "./ui/badge";
import { Icon } from "./ui/icon";

type DealCardProps = {
  rank?: number;
  merchant: string;
  title: string;
  imageUrl?: string;
  price: string;
  originalPrice?: string;
  dropLabel?: string;
  /** Marks the cheapest offer in the current result set. */
  bestPrice?: boolean;
  /** Exact listing URL returned by the source. Opens in a new tab. */
  dealUrl: string;
  /** Internal product detail page, when a product match exists. */
  productHref?: string;
  onDealClick?: () => void;
  onProductClick?: () => void;
  onFollow?: () => void;
  followed?: boolean;
};

function isGoogleHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "google.com" || host.endsWith(".google.com");
  } catch {
    return false;
  }
}

export function DealCard({
  rank,
  merchant,
  title,
  imageUrl,
  price,
  originalPrice,
  dropLabel,
  bestPrice = false,
  dealUrl,
  productHref,
  onDealClick,
  onProductClick,
  onFollow,
  followed = false,
}: DealCardProps) {
  const dealIsGoogle = isGoogleHost(dealUrl);
  const dealLabel = dealIsGoogle
    ? "View on Google Shopping"
    : merchant.trim()
      ? `View at ${merchant}`
      : "View Deal";

  return (
    <GlassCard className="flex flex-col relative overflow-hidden group h-full">
      <div className="absolute top-0 left-0 right-0 p-3 z-10 flex justify-between items-start pointer-events-none">
        {typeof rank === "number" ? (
          <div className="pointer-events-auto">
            <Badge variant="rank" rank={rank} />
          </div>
        ) : (
          <span></span>
        )}
        <div className="flex flex-col items-end gap-2 pointer-events-auto">
          <button
            type="button"
            aria-label="Save Deal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest/80 text-outline shadow-sm backdrop-blur-sm transition-colors hover:text-primary"
          >
            <Icon name="bookmark" />
          </button>
          {onFollow ? (
            <button
              type="button"
              onClick={onFollow}
              className="bg-surface-container-lowest/90 backdrop-blur-sm text-label-sm text-primary px-2.5 py-1 rounded-full shadow-sm hover:bg-surface-container-low transition-colors"
            >
              {followed ? "Following" : "Follow"}
            </button>
          ) : null}
        </div>
      </div>
      <div className="relative flex h-48 w-full items-center justify-center overflow-hidden border-b border-outline-variant bg-white p-4">
        {imageUrl ? (
          <img
            alt={title}
            src={imageUrl}
            className="max-h-full max-w-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <Icon name="image" size={48} className="text-outline" />
        )}
      </div>
      <div className="p-4 flex flex-col flex-1 gap-3">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <Icon name="storefront" size={14} className="text-secondary" />
            <span className="text-label-md text-secondary">{merchant}</span>
          </div>
          <h3 className="text-title-lg text-on-surface line-clamp-2 leading-tight group-hover:text-primary transition-colors">
            {title}
          </h3>
        </div>
        <div className="mt-auto">
          <div className="mb-3">
            <div className="flex items-baseline gap-2">
              <span className="text-headline-md text-primary">{price}</span>
              {originalPrice ? (
                <span className="text-label-md text-outline line-through">{originalPrice}</span>
              ) : null}
            </div>
            {dropLabel ? (
              <span className="text-label-sm text-savings font-bold">{dropLabel}</span>
            ) : null}
            {bestPrice ? (
              <span className="ml-2 text-label-sm text-accent bg-accent-soft px-2 py-0.5 rounded-full">
                Best price
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={dealUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onDealClick}
              className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-sm bg-primary-gradient py-2.5 font-title-md text-title-md text-on-primary shadow-card transition-opacity hover:opacity-90 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {dealLabel}
              <Icon name="open_in_new" size={18} />
            </a>
            {productHref ? (
              <Link
                href={productHref}
                onClick={onProductClick}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-2.5 text-label-md text-on-surface transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                View product
                <Icon name="arrow_forward" size={14} />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </GlassCard>
  );
}

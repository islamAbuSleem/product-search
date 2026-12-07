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
            className="bg-surface-container-lowest/80 backdrop-blur-sm text-outline hover:text-primary transition-colors p-1.5 rounded-full shadow-sm inline-flex items-center justify-center leading-none"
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
      <div className="h-48 bg-surface-container-low relative w-full overflow-hidden border-b border-outline-variant flex items-center justify-center p-4">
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
              className="flex-1 bg-primary text-on-primary font-title-md text-title-md py-2.5 rounded-lg flex items-center justify-center gap-2 hover:bg-primary/90 transition-all shadow-sm active:scale-[0.98]"
            >
              {dealLabel}
              <Icon name="open_in_new" size={18} />
            </a>
            {productHref ? (
              <Link
                href={productHref}
                onClick={onProductClick}
                className="shrink-0 inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-lg border border-outline-variant text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors bg-surface-container-lowest"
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

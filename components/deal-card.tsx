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
  /** Marks the cheapest offer in the current result set. Callers must only
   * set this when the set has more than one offer. */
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

const primaryActionClass =
  "inline-flex min-h-11 w-full min-w-0 flex-1 items-center justify-center gap-2 rounded-sm bg-primary-gradient px-4 py-2.5 text-title-md text-on-primary shadow-card transition hover:opacity-90 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background min-[480px]:w-auto";
const secondaryActionClass =
  "inline-flex min-h-11 w-full min-w-0 flex-1 items-center justify-center gap-1.5 rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-2.5 text-label-md text-on-surface transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background min-[480px]:w-auto";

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
  const merchantName = merchant.trim();
  const externalLabel = dealIsGoogle
    ? "Google Shopping"
    : merchantName
      ? `Visit ${merchantName}`
      : "Visit merchant";

  const externalLink = (className: string) => (
    <a
      href={dealUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onDealClick}
      className={className}
    >
      <span className="min-w-0 truncate">{externalLabel}</span>
      <Icon name="open_in_new" size={18} className="shrink-0" />
    </a>
  );

  return (
    <GlassCard className="group relative flex h-full flex-col overflow-hidden">
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden border-b border-outline-variant bg-white p-3">
        {imageUrl ? (
          <img
            alt={title}
            src={imageUrl}
            className="max-h-full max-w-full rounded-md object-contain outline-1 outline-solid -outline-offset-1 outline-outline-variant transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <Icon name="image" size={48} className="text-outline" />
        )}
        {typeof rank === "number" ? (
          <div className="absolute left-3 top-3 z-10">
            <Badge variant="rank" rank={rank} />
          </div>
        ) : null}
        {bestPrice ? (
          <div className="absolute right-3 top-3 z-10">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-accent-soft px-2.5 py-1 text-label-sm font-bold text-accent shadow-sm">
              <Icon name="trophy" size={14} />
              Best price
            </span>
          </div>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="flex min-w-0 items-center justify-between gap-2">
          {merchantName ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1 text-label-md text-on-surface shadow-sm">
              <Icon name="storefront" size={14} className="shrink-0 text-secondary" />
              <span className="truncate">{merchantName}</span>
            </span>
          ) : (
            <span />
          )}
          {onFollow ? (
            <button
              type="button"
              onClick={onFollow}
              aria-pressed={followed}
              aria-label={followed ? `Following ${title}` : `Follow ${title}`}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 text-label-sm text-on-surface transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Icon
                name="favorite"
                size={16}
                fill={followed}
                className={followed ? "text-error" : undefined}
              />
              {followed ? "Following" : "Follow"}
            </button>
          ) : null}
        </div>
        <h3 className="line-clamp-2 min-h-14 text-title-lg text-on-surface transition-colors group-hover:text-primary">
          {title}
        </h3>
        <div className="mt-auto min-w-0">
          <div className="flex min-h-8 flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-2xl font-extrabold leading-8 text-primary">{price}</span>
            {originalPrice ? (
              <span className="text-body-md text-outline line-through">{originalPrice}</span>
            ) : null}
          </div>
          <div className="mt-1 flex min-h-6 flex-wrap items-center gap-2">
            {dropLabel ? (
              <span className="inline-flex items-center rounded-full bg-savings-soft px-2 py-0.5 text-label-sm font-bold text-savings">
                {dropLabel}
              </span>
            ) : null}
          </div>
          <div className="mt-3 flex flex-col gap-2 min-[480px]:flex-row">
            {productHref ? (
              <>
                <Link
                  href={productHref}
                  onClick={onProductClick}
                  className={primaryActionClass}
                >
                  <span className="truncate">View product</span>
                  <Icon name="arrow_forward" size={18} className="shrink-0" />
                </Link>
                {externalLink(secondaryActionClass)}
              </>
            ) : (
              externalLink(primaryActionClass)
            )}
          </div>
        </div>
      </div>
    </GlassCard>
  );
}

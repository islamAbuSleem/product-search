"use client";

import { Icon } from "@/components/ui/icon";

export type OfferRow = {
  id: string;
  merchant: string;
  price: string;
  originalPrice?: string;
  savings?: string;
  href: string;
  isLowest: boolean;
  isSelected: boolean;
};

type OfferTableProps = {
  productId: string;
  rows: OfferRow[];
};

function isGoogleHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "google.com" || host.endsWith(".google.com");
  } catch {
    return false;
  }
}

function actionLabel(href: string, merchant: string): string {
  if (isGoogleHost(href)) return "View on Google Shopping";
  return merchant.trim() ? `View at ${merchant.trim()}` : "View deal";
}

function trackClickOut(row: OfferRow, productId: string) {
  if (typeof window === "undefined") return;
  const ph = (window as unknown as { posthog?: { capture: (e: string, p?: unknown) => void } })
    .posthog;
  ph?.capture("deal_click_out", {
    dealId: row.id,
    merchant: row.merchant,
    url: row.href,
    productId,
  });
}

export function OfferTable({ productId, rows }: OfferTableProps) {
  return (
    <div className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest shadow-card">
      <table className="w-full text-left">
        <caption className="sr-only">Offers sorted by price, lowest first</caption>
        <thead className="hidden bg-surface-container-low text-label-md text-secondary md:table-header-group">
          <tr>
            <th scope="col" className="px-md py-3 font-semibold">
              Store
            </th>
            <th scope="col" className="px-md py-3 font-semibold">
              Price
            </th>
            <th scope="col" className="px-md py-3 font-semibold">
              Savings
            </th>
            <th scope="col" className="px-md py-3 text-right font-semibold">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody className="md:divide-y md:divide-outline-variant">
          {rows.map((row) => (
            <tr
              key={row.id}
              data-selected={row.isSelected || undefined}
              data-lowest={row.isLowest || undefined}
              className={`block border-b border-outline-variant p-md last:border-b-0 md:table-row md:border-b md:p-0 ${
                row.isSelected ? "bg-primary-fixed/40" : ""
              }`}
            >
              <td className="block md:table-cell md:px-md md:py-4">
                <div className="flex items-start justify-between gap-sm">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container text-secondary">
                      <Icon name="storefront" size={16} />
                    </span>
                    <span className="truncate text-body-md font-semibold text-on-surface">
                      {row.merchant}
                    </span>
                    {row.isLowest ? (
                      <span className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-label-sm font-semibold text-accent">
                        Lowest
                      </span>
                    ) : null}
                  </div>
                  <span className="shrink-0 font-heading text-title-lg font-bold text-primary md:hidden">
                    {row.price}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 md:hidden">
                  {row.originalPrice ? (
                    <span className="text-label-md text-outline line-through">{row.originalPrice}</span>
                  ) : null}
                  {row.savings ? (
                    <span className="text-label-md font-semibold text-savings">{row.savings}</span>
                  ) : null}
                </div>
              </td>
              <td className="hidden whitespace-nowrap md:table-cell md:px-md md:py-4">
                <span className="font-heading text-title-lg font-bold text-primary">{row.price}</span>
                {row.originalPrice ? (
                  <span className="ml-2 text-label-md text-outline line-through">
                    {row.originalPrice}
                  </span>
                ) : null}
              </td>
              <td className="hidden whitespace-nowrap md:table-cell md:px-md md:py-4">
                {row.savings ? (
                  <span className="text-label-md font-semibold text-savings">{row.savings}</span>
                ) : (
                  <span className="text-label-md text-secondary">-</span>
                )}
              </td>
              <td className="mt-sm block md:mt-0 md:table-cell md:px-md md:py-4 md:text-right">
                <a
                  href={row.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackClickOut(row, productId)}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-sm border border-outline-variant bg-surface-container-lowest px-4 py-2 text-label-md font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background md:w-auto"
                >
                  {actionLabel(row.href, row.merchant)}
                  <Icon name="open_in_new" size={16} />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

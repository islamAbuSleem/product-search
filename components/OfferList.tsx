"use client"

import {useState} from "react"
import {useUser} from "@clerk/nextjs"
import type {DealResult} from "@/lib/search/schema"
import {DealCard} from "@/components/deal-card"
import {Icon} from "@/components/ui/icon"

type OfferListProps = {
  productId: string
  offers: DealResult[]
  highlightOfferId?: string
}

export function OfferList({productId, offers, highlightOfferId}: OfferListProps) {
  const {isSignedIn} = useUser()
  const [followed, setFollowed] = useState(false)

  if (offers.length === 0) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg text-center text-body-md text-on-surface-variant">
        No offers yet for this product.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
      {offers.map((offer) => {
        const isHighlight = highlightOfferId === offer.id
        return (
          <div
            key={offer.id}
            className={`relative rounded-lg p-2 ${isHighlight ? "ring-2 ring-primary border border-primary" : ""}`}
          >
            <DealCard
              merchant={offer.merchant}
              title={offer.title}
              imageUrl={offer.thumbnail}
              price={`$${offer.price.toFixed(2)}`}
              originalPrice={offer.originalPrice ? `$${offer.originalPrice.toFixed(2)}` : undefined}
              dropLabel={offer.discountAmount}
              href={offer.url}
            />
            <a
              href={offer.url}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-14 right-3 text-label-sm text-primary hover:underline bg-surface-container-lowest/90 px-2 py-1 rounded-sm"
              onClick={() => {
                if (typeof window !== "undefined") {
                  const ph = (window as unknown as {posthog?: {capture: (e: string, p?: unknown) => void}}).posthog
                  ph?.capture("deal_click_out", {dealId: offer.id, merchant: offer.merchant, url: offer.url, productId})
                }
              }}
            >
              Buy on {offer.merchant} <Icon name="open_in_new" size={12} />
            </a>
            {isSignedIn ? (
              <button
                type="button"
                onClick={async () => {
                  setFollowed(true)
                  await fetch("/api/saved-searches", {
                    method: "POST",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify({productId}),
                  })
                }}
                className="absolute top-3 right-3 text-label-sm text-primary hover:underline bg-surface-container-lowest/90 px-2 py-1 rounded-sm"
              >
                {followed ? "Following" : "Follow product"}
              </button>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

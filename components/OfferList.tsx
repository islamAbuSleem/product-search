"use client"

import {useState} from "react"
import {useUser} from "@clerk/nextjs"
import type {DealResult} from "@/lib/search/schema"
import {DealCard} from "@/components/deal-card"

type OfferListProps = {
  productId: string
  offers: DealResult[]
  highlightOfferId?: string
}

function trackClickOut(offer: DealResult, productId: string) {
  if (typeof window === "undefined") return
  const ph = (window as unknown as {posthog?: {capture: (e: string, p?: unknown) => void}}).posthog
  ph?.capture("deal_click_out", {dealId: offer.id, merchant: offer.merchant, url: offer.url, productId})
}

export function OfferList({productId, offers, highlightOfferId}: OfferListProps) {
  const {isSignedIn} = useUser()
  const [followed, setFollowed] = useState(false)
  const [followPending, setFollowPending] = useState(false)
  const [followError, setFollowError] = useState<string | null>(null)

  async function handleFollow() {
    setFollowPending(true)
    setFollowError(null)
    setFollowed(true)
    try {
      const res = await fetch("/api/saved-searches", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({productId}),
      })
      if (!res.ok) throw new Error("Follow failed")
    } catch {
      setFollowed(false)
      setFollowError("Could not follow this product. Try again.")
    } finally {
      setFollowPending(false)
    }
  }

  if (offers.length === 0) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg text-center text-body-md text-on-surface-variant">
        No offers yet for this product.
      </div>
    )
  }

  return (
    <div className="space-y-md">
      {isSignedIn ? (
        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            onClick={handleFollow}
            disabled={followed || followPending}
            className="text-label-md text-primary hover:underline disabled:opacity-60"
          >
            {followed ? "Following" : "Follow product"}
          </button>
          {followError ? (
            <p role="alert" className="text-label-sm text-error">
              {followError}
            </p>
          ) : null}
        </div>
      ) : null}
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
                dealUrl={offer.directUrl ?? offer.url}
                onDealClick={() => trackClickOut(offer, productId)}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

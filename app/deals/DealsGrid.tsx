"use client"

import {useMemo, useState} from "react"
import {DealCard} from "@/components/deal-card"
import type {DealResult} from "@/lib/search/schema"

type CachedDeal = DealResult & {query: string; storedAt: number}

export function DealsGrid({deals}: {deals: CachedDeal[]}) {
  const [sortBy, setSortBy] = useState("Ranked Value")
  const sorted = useMemo(() => {
    const list = [...deals]
    if (sortBy === "Price: Low to High") return list.sort((a, b) => a.price - b.price)
    if (sortBy === "Discount %") {
      return list.sort((a, b) => {
        const da = a.originalPrice ? (a.originalPrice - a.price) / a.originalPrice : 0
        const db = b.originalPrice ? (b.originalPrice - b.price) / b.originalPrice : 0
        return db - da
      })
    }
    return list.sort((a, b) => b.storedAt - a.storedAt)
  }, [deals, sortBy])

  return (
    <>
      <div className="flex items-center gap-sm mb-md">
        <span className="text-label-md text-secondary">Sort by:</span>
        <select
          aria-label="Sort deals"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="bg-surface-container-lowest border border-outline-variant rounded-sm text-body-md px-3 py-1.5"
        >
          <option>Ranked Value</option>
          <option>Price: Low to High</option>
          <option>Discount %</option>
        </select>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-md">
        {sorted.map((deal) => (
          <DealCard
            key={deal.id}
            merchant={deal.merchant}
            title={deal.title}
            imageUrl={deal.thumbnail}
            price={`$${deal.price.toFixed(2)}`}
            originalPrice={deal.originalPrice ? `$${deal.originalPrice.toFixed(2)}` : undefined}
            dropLabel={deal.discountAmount}
            href={deal.url}
          />
        ))}
      </div>
    </>
  )
}

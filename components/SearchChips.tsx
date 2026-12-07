"use client"

import {useRouter} from "next/navigation"
import {Icon} from "@/components/ui/icon"

type SearchChipsProps = {
  queries: string[]
}

export function SearchChips({queries}: SearchChipsProps) {
  const router = useRouter()
  if (queries.length === 0) return null
  const seen = new Set<string>()
  const unique = queries.filter((q) => {
    const k = q.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  return (
    <div className="flex flex-wrap gap-sm">
      {unique.map((q) => (
        <button
          key={q}
          type="button"
          onClick={() => router.push(`/?q=${encodeURIComponent(q)}`)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
        >
          <Icon name="search" size={14} />
          {q}
        </button>
      ))}
    </div>
  )
}

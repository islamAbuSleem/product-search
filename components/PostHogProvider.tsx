"use client"

import {useEffect} from "react"
import posthog from "posthog-js"
import {PostHogProvider as Provider} from "posthog-js/react"

export function PostHogProvider({children}: {children: React.ReactNode}) {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com"

  useEffect(() => {
    if (!key) return
    if (posthog.__loaded) return
    posthog.init(key, {
      api_host: host,
      capture_pageview: true,
      capture_pageleave: true,
    })
  }, [key, host])

  if (!key) return <>{children}</>
  return <Provider client={posthog}>{children}</Provider>
}

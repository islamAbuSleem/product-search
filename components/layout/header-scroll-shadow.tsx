"use client"

import {useEffect} from "react"

/** Adds the header shadow only after the page scrolls. */
export function HeaderScrollShadow() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-site-header]")
    if (!header) return
    const onScroll = () => {
      header.classList.toggle("header-scrolled", window.scrollY > 4)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, {passive: true})
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return null
}

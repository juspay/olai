/**
 * Publish the phone's bottom chrome and the page's scroll padding as CSS
 * custom properties on `:root`.
 *
 * The list column's width is the static `--width-list` token now; only the
 * phone's bar is live. `--height-bottom-chrome` follows whether the bar is
 * drawn, and `scroll-padding-top` follows the chrome a phone pins over the
 * page.
 */

import { createEffect, onCleanup } from "solid-js"

import { desktop, phoneTabs, thumbBar } from "./live.ts"

/** Keep `--height-bottom-chrome` in step with whether a phone's thumb bar is
 *  drawn (`thumbBar`, of whether anybody sits in it — `seated` — which is what
 *  `../Frame.tsx` reads), and the document's own `scroll-padding-top` in step
 *  with the chrome a phone pins over the page. */
export const publishLayoutCss = (seated: () => boolean): void => {
  const style = document.documentElement.style
  const previous = ["--height-bottom-chrome", "scroll-padding-top"].map((name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const)
  onCleanup(() => {
    for (const [name, value, priority] of previous) {
      if (value) style.setProperty(name, value, priority)
      else style.removeProperty(name)
    }
  })
  createEffect(
    () => ({
      // The thumb bar is the phone's: a desktop reserves nothing at its foot,
      // and neither does a phone whose page in front is drawn without it.
      bottom: thumbBar(seated()) ? "var(--height-thumbs)" : "0px",
      // WHAT AN IN-PAGE JUMP KEEPS CLEAR. On a phone the DOCUMENT is the
      // scrollport and the bar — with the strip of tabs under it while a lane
      // has one — is pinned over its top, so a `#heading` followed there landed
      // under that chrome, with the line somebody asked for behind it. A
      // desktop's columns are their own scrollports and clear their own chrome,
      // so nothing is written there at all.
      scrollPadding: desktop() ? undefined
        : phoneTabs() ? "calc(var(--height-header) + var(--height-tabs))" : "var(--height-header)",
    }),
    (next) => {
      const root = document.documentElement
      root.style.setProperty("--height-bottom-chrome", next.bottom)
      if (next.scrollPadding === undefined) root.style.removeProperty("scroll-padding-top")
      else root.style.setProperty("scroll-padding-top", next.scrollPadding)
    },
    { name: "layout.css" },
  )
}

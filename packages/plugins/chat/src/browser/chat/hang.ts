/**
 * WHICH WAY A LIST HUNG FROM A CHAT PAGE'S STATUS BAR OPENS, and how tall it
 * may be — the model list (`./Model.tsx`) and the strips' panel
 * (`./Strips.tsx`), both hung from the bar's box.
 *
 * The bar is pinned to the bottom of the page, so up is usually the room. But
 * a conversation shorter than the screen leaves the bar where its last line
 * ends, near the top, and a list opened upward there runs under the app's
 * pinned chrome where nothing in it can be pressed. So the side with more
 * room wins, and the model list, which can be long, is cut to that room.
 *
 * THE TOP OF THE ROOM is the chrome the root reserves for jumps (its
 * `scroll-padding-top`, which is `--height-chrome` resolved to pixels,
 * `olai-plugin-layout`'s `all.css`) and the page's own pinned name line under
 * it, which is one line of the title size.
 *
 * THE BOTTOM OF THE ROOM is what the layout keeps clear for its bars — the
 * phone's thumb bar while one is drawn, and the home indicator
 * (`--clearance-bars`, the same `all.css`) — and not the window's edge: a list
 * hung into the last stretch of a node's page ran under the thumb bar, where
 * its last rows were drawn and pressable by nothing.
 */

/** The chat page's pinned name line, at its title size and padding. */
const NAME_LINE = 48
/** Clear of the bar, and of the edge it opens toward. */
const GAP = 8

export interface Hang {
  readonly up: boolean
  /** The most the list may take, in pixels. */
  readonly room: number
}

/** The layout's bars at the foot of the page, resolved to pixels — read
 *  through a box sized by them, since the property is a sum of `var()`s and
 *  `env()`, and nought where no layout publishes it. */
const barsBelow = (): number => {
  const probe = document.createElement("div")
  probe.style.cssText = "position:fixed;visibility:hidden;height:var(--clearance-bars,0px)"
  document.body.append(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}

/** The room under a box, down to the bars at the foot of the page. */
const roomBelow = (box: DOMRect): number => window.innerHeight - barsBelow() - box.bottom - GAP

export const hangFrom = (bar: Element): Hang => {
  const box = bar.getBoundingClientRect()
  const chrome = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  const above = box.top - chrome - NAME_LINE - GAP
  const below = roomBelow(box)
  return above >= below ? { up: true, room: above } : { up: false, room: below }
}

/** ...and a list that always hangs DOWN from its box — the model list on an
 *  agent line at the top of a page — cut to the room under it. */
export const hangDown = (from: Element): Hang => ({ up: false, room: roomBelow(from.getBoundingClientRect()) })

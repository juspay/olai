/**
 * A CONVERSATION IS DRAWN ONCE.
 *
 * A chat has its own page now (`./route.ts`), and that page can be a pane
 * beside the thing it is about. The places that drew a conversation before it
 * had an address are all still there — the fold under a row, the foot of a
 * node's page, the seat under a note — and each of them would happily draw
 * the SAME conversation a column away from itself.
 *
 * Twice is not a cosmetic problem. A transcript is a thing somebody is
 * reading and a composer is a thing somebody is typing into: two of each means
 * a draft in the one that is not looked at, a scroll that jumps in the other
 * when the agent says something, and two faces racing to anchor the same
 * arriving row. So wherever a pane in this layout is already drawing an
 * item's chat, every other place says so in one line and focuses that pane
 * instead — the conversation itself stays where the person put it.
 *
 * WHICH PANE, as a pure function of the pane routes and the item key, so the
 * rule is a table (`./beside.test.ts`) rather than three components' guesses.
 * The pane that DRAWS is the leftmost one whose page is that chat — named,
 * rather than "any pane but mine", so that two panes on one chat page settle
 * on the same answer instead of each pointing at the other and neither
 * drawing anything.
 */

import { itemKey } from "@olai/format"
import type { Route } from "olai-plugin-navigation/routes"
import { createSignal, type Accessor } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"

import { chatPage } from "./route.ts"

/** The pane whose page is this item's chat, or `null`. FIRST IN PANE ORDER:
 *  two panes on one chat is something a person can arrange by hand, and the
 *  leftmost of them is the one that draws the conversation and the one the
 *  others point at.
 *
 *  This is the answer a PRESS wants — go to where the chat already is,
 *  whichever pane that is, including the one pressing. */
export const drawnIn = (routes: ReadonlyArray<Route>, key: string): number | null => {
  const at = routes.findIndex((route) => {
    const item = chatPage.value(route)
    return item !== null && itemKey(item) === key
  })
  return at < 0 ? null : at
}

/** {@link drawnIn} FOR EVERY KEY AT ONCE: each chat a pane draws, by its
 *  item's key, to the leftmost pane whose page it is. One walk over the
 *  panes, so a page can keep every answer in one place and tell each reader
 *  only when its own moved (`./drawn.ts`). */
export const drawnByKey = (routes: ReadonlyArray<Route>): ReadonlyMap<string, number> => {
  const drawn = new Map<string, number>()
  routes.forEach((route, at) => {
    const item = chatPage.value(route)
    if (item === null) return
    const key = itemKey(item)
    if (!drawn.has(key)) drawn.set(key, at)
  })
  return drawn
}

/** The pane drawing an item's chat as seen FROM pane `here`, over the answer
 *  {@link drawnByKey} found: the pane which draws is told `null` — it draws
 *  the conversation rather than a sentence about its own column. PURE, so
 *  the rule is a bun test over lists of routes (`./beside.test.ts`) rather
 *  than a mounted layout (`./ChatBeside.tsx` reads it for its own pane). */
export const besideOf = (at: number | undefined, here: number): number | null =>
  at === undefined || at === here ? null : at

/** ONE PAGE MARGIN'S CLAIM: this pane is drawing this chat's conversation in
 *  its margin. A claim is per pane and per key, because two panes can show
 *  two different pages and only the one that holds the claim owns the
 *  conversation. */
export interface MarginClaim {
  readonly pane: string
  readonly index: number
  readonly key: string
}

/** The pane that owns a chat's margin conversation: the leftmost claim. */
export const marginOwner = (
  claims: ReadonlyArray<MarginClaim>,
  key: string,
): MarginClaim | undefined => claims
  .filter((claim) => claim.key === key)
  .reduce<MarginClaim | undefined>((first, claim) =>
    first === undefined || claim.index < first.index ? claim : first, undefined)

/** Whether any margin holds this conversation — so every other face draws the
 *  line saying where it is rather than a second transcript. */
export const marginHolds = (
  claims: ReadonlyArray<MarginClaim>,
  _pane: string,
  key: string,
): boolean => claims.some((claim) => claim.key === key)

export interface MarginClaims {
  readonly claims: Accessor<ReadonlyArray<MarginClaim>>
  readonly hold: (token: object, pane: string, index: number, key: string) => void
  readonly release: (token: object) => void
}

/** THE ACTIVATION'S IN-PANE CLAIMS, held by one token per mounted margin. */
export const createMarginClaims = (): MarginClaims => {
  const [claims, setClaims] = createSignal<ReadonlyArray<MarginClaim>>([])
  const held = new Map<object, MarginClaim>()
  const publish = () => setClaims([...held.values()])
  return {
    claims,
    hold: (token, pane, index, key) => {
      held.set(token, { pane, index, key })
      publish()
    },
    release: (token) => {
      if (held.delete(token)) publish()
    },
  }
}

const marginClaims = heldService<MarginClaims>()
export const holdMarginClaims = marginClaims.hold
export const currentMarginClaims = marginClaims.read


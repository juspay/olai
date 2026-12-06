/**
 * WHEN A ROSTER FRAME IS A REDIAL, and when it is a frame to keep the wire for.
 *
 * This is the rule `../wire.ts` compares against on every roster publication.
 * The failure it exists for: a config edit on a row that is not
 * `configUpdates: "live"` restarts the row's server fiber, the serve drops its
 * surface sibling and mounts a fresh one, and the roster can come back with the
 * same names, the same state and the same config. A signature of names alone
 * called that unchanged, the tab kept its wire, and every standing
 * subscription on the page went quiet while the socket stayed open.
 *
 * Pure, so it needs neither a socket nor a browser.
 */

import { expect, test } from "bun:test"

import { refreshesConnection, restartRows, signatureOf, type Following, type Named } from "./signature.ts"

const git = (generation?: number): Named => ({ id: "git", chunk: null, generation })

/** One roster row plus a field the signature is deliberately blind to. */
const kolu = (commit: string): Named & { readonly config: { readonly commit: string } } =>
  ({ id: "kolu", chunk: null, generation: 1, config: { commit } })

test("a config-only frame with the same mount generation does not redial", () => {
  // The row restarted its fiber for a config it handles itself ("live"), or a
  // republish said nothing new: the wire this tab holds is still the right one.
  // The second frame carries a CONFIG that differs, which is the field the
  // signature must ignore — a value the row handles itself is not a move.
  const first = kolu("manual")
  const second = kolu("auto")
  expect(signatureOf([git(3), first])).toBe(signatureOf([git(3), second]))
  expect(restartRows([git(3), first], [git(3), second])).toEqual([])
})

test("a new mount generation redials that row", () => {
  expect(signatureOf([git(4)])).not.toBe(signatureOf([git(3)]))
})

test("a browser-half URL and a reordered roster are both in the signature", () => {
  // The URL is the module this build loads, so a different one is different
  // code. Order is the registry's and stable; a reorder is still a different
  // joined list, which is what the comparison is about.
  expect(signatureOf([{ id: "defined", chunk: "/_olai/plugins/defined-1.js", generation: 1 }]))
    .not.toBe(signatureOf([{ id: "defined", chunk: "/_olai/plugins/defined-2.js", generation: 1 }]))
  const one: Named = { id: "one", chunk: null, generation: 2 }
  const two: Named = { id: "two", chunk: null, generation: 1 }
  expect(signatureOf([one, two])).not.toBe(signatureOf([two, one]))
})

test("an older serve's absent generation reads as the first mount", () => {
  expect(signatureOf([{ id: "git", chunk: null }])).toBe(signatureOf([git(0)]))
})

test("a row the tab has not heard a generation for is not restarted on the first roster", () => {
  // The bootstrap selection a slow first frame races onto the roster names no
  // mount at all. That is "unknown", not "mount zero" — restarting every
  // plugin to answer it would throw away state for a roster that has not moved.
  expect(restartRows([{ id: "git", chunk: null }], [git(1)])).toEqual([])
  // A generation the tab HAS seen moving is a remount.
  expect(restartRows([git(1)], [git(2)])).toEqual(["git"])
  // A browser half served from a new URL is new code, whatever its mount says
  // — the latent bug this arm fixes: a vault-defined half was re-imported but
  // its old activation stayed mounted.
  expect(restartRows(
    [{ id: "defined", chunk: "/_olai/plugins/defined-1.js" }],
    [{ id: "defined", chunk: "/_olai/plugins/defined-2.js" }],
  )).toEqual(["defined"])
})

test("no plugins is the empty signature", () => {
  expect(signatureOf([])).toBe("")
})

// WHEN THE OPEN SOCKET IS REFRESHED. What a socket keeps is fixed at its
// accept, and kolu's `redial` dials nothing for an unchanged surface map, so
// the rule names the two changes that leave an unchanged map over a socket
// that no longer describes the server (juspay/olai#766, #772).
const frame = (rows: ReadonlyArray<Named>, upgrade?: number): Following => ({ rows, upgrade })
const serving = (...ids: ReadonlyArray<string>) => (id: string): boolean => ids.includes(id)
const chat = (generation: number): Named => ({ id: "chat", chunk: null, generation })

test("a moved sign-in mount is a different roster and asks for a refresh; the same one does not", () => {
  expect(signatureOf([git(3)], 2)).not.toBe(signatureOf([git(3)], 3))
  expect(refreshesConnection(frame([git(3)], 2), frame([git(3)], 3), serving())).toBe(true)
  expect(signatureOf([git(3)], 2)).toBe(signatureOf([git(3)], 2))
  expect(refreshesConnection(frame([git(3)], 2), frame([git(3)], 2), serving("git"))).toBe(false)
  // Absent reads as 0, on either side: no row signs connections in.
  expect(signatureOf([git(3)])).toBe(signatureOf([git(3)], 0))
  expect(refreshesConnection(frame([git(3)]), frame([git(3)], 0), serving("git"))).toBe(false)
  expect(refreshesConnection(undefined, frame([], 1), serving())).toBe(true)
  expect(refreshesConnection(frame([], 1), frame([]), serving())).toBe(true)
})

test("a row serving a surface, mounted again, asks for a refresh: the socket holds its old handlers", () => {
  expect(refreshesConnection(frame([git(3), chat(1)]), frame([git(3), chat(2)]), serving("git", "chat"))).toBe(true)
  // ...and the same mount, a config the row handled itself, does not.
  expect(refreshesConnection(frame([git(3), chat(1)]), frame([git(3), chat(1)]), serving("git", "chat"))).toBe(false)
})

test("a row serving no surface, mounted again, keeps the socket: nothing on it is that row's", () => {
  expect(refreshesConnection(frame([git(3), chat(1)]), frame([git(3), chat(2)]), serving("git"))).toBe(false)
})

test("a row arriving or leaving keeps the socket: the surface map moved, and kolu dials for it", () => {
  expect(refreshesConnection(frame([git(3)]), frame([git(3), chat(1)]), serving("git", "chat"))).toBe(false)
  expect(refreshesConnection(frame([git(3), chat(1)]), frame([git(3)]), serving("git", "chat"))).toBe(false)
})

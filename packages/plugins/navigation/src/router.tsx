import { createLane } from "./live.ts"
/**
 * The address bar, as a signal — and the one component allowed to change it.
 *
 * Which page is open is a ROUTE rather than a piece of component state, so
 * every page in this app is a link someone can send, and the back button is
 * the history the browser already keeps. A workspace is a LIST of those
 * routes (`./workspace.ts`); one pane is the address this app has always
 * written, and two or more encode the list so reload, Back and a shared
 * URL restore the same layout.
 *
 * `<Link>` is what makes it real: a real `<a href>`, so middle-click, ⌘-click
 * and "copy link address" behave the way they do everywhere else, with a plain
 * left click intercepted and answered in the pane the link was drawn in, and
 * Alt+click opening the pane to its right.
 *
 * The router reaches the tree through a context rather than a prop, so drawing
 * a tree of a thousand rows does not thread a navigate callback through every
 * one of them.
 */
import type { Lane, NavigationRouter } from "./routing.tsx"
import {
createEffect,
createSignal,
createMemo,
createRoot,
flush,
getOwner,
runWithOwner,
onCleanup
} from "solid-js"

import { type Landings, landingsOf, nowhere } from "./landing.ts"
import { goToPlace } from "./places.ts"
import { routing } from "./pages.ts"
import { createScrollMemory } from "./scroll.ts"
import { legacyZoomHref, hrefOfWorkspace, isLone, focusedRoute, type Workspace, workspaceOf, WORKSPACE_PREFIX } from "./workspace.ts"

/** What this app keeps on a history entry, which is a NAME for it and nothing
 *  else: what was on screen is derived from the address, and a second copy of
 *  it in `history.state` would be a copy that could disagree with the URL. */
interface Entry {
  readonly links?: 2
  readonly key: string
}

let minted = 0
const mintKey = (): string => `${performance.timeOrigin}#${++minted}`

const keyIn = (state: unknown): string | undefined => {
  const entry = state as Partial<Entry> | null
  return typeof entry?.key === "string" ? entry.key : undefined
}

const here = (): string => {
  const href = location.pathname + location.search + location.hash
  const key = keyIn(history.state)
  if (key !== undefined && history.state?.links !== 2) return legacyZoomHref(href)
  // A stored/split address opened directly predating the reveal grammar:
  // `/s/<outline>/%23<node>` named a zoom destination in the second pane.
  if (key === undefined && href.startsWith(WORKSPACE_PREFIX)) return legacyZoomHref(href)
  return href
}

export const createRouter = (): NavigationRouter => {
  const owner = getOwner()
  type Live = ReturnType<typeof createLane> & { dispose: () => void }
  const [contentVisibility, setContentVisibility] = createSignal<readonly { shown: () => boolean }[]>([])
  const drawn = createMemo(() => contentVisibility().length === 0 || contentVisibility().some(row => row.shown()))
  let first!: Live
  const workspace = () => first.value.workspace()
  const setWorkspace = (next: Workspace) => first.setWorkspace(next, here())
  const setLandings = (next: Landings) => first.setLandings(next)

  // THE NAME OF THE ENTRY UNDER THE READER, kept turn and turn about — the
  // one question a popstate cannot answer from its payload alone: did the
  // event TRAVERSE to another entry (whose key the router knows, every entry
  // it ever wrote being keyed once — a push mints, a replace keeps THE SAME
  // entry's name), or did the BROWSER move inside this document? A
  // same-document navigation births an entry with no name of ours on it: that
  // popstate is the address bar SPEAKING, not the reader going back.
  const stamp = (key: string): Entry => ({ links: 2, key })
  /** The name of the entry under the reader, minted and written onto it where
   *  it has none. */
  const nameHere = (): string => {
    const known = keyIn(history.state)
    if (known !== undefined) return known
    const key = mintKey()
    history.replaceState(stamp(key), "")
    return key
  }

  const initial = here()
  if (initial !== location.pathname + location.search + location.hash) history.replaceState({ ...history.state, links: 2 }, "", initial)
  let currentKey = nameHere()
  const scroll = createScrollMemory(() => keyIn(history.state))

  /**
   * WHAT THE LANDINGS ARE AFTERWARDS is every caller's to say, and each of them
   * says one of three things.
   *
   * A verb that NAVIGATES one pane answers with {@link marked} of that pane,
   * about the route it navigated TO — a landing where the new address names a
   * section, nothing where it does not, and every other pane's left exactly as
   * it was, because what happened next door is not news about them.
   *
   * A verb that RENUMBERS the panes — opening one, closing one, reordering —
   * answers {@link nowhere} of the panes it leaves, or that with only the
   * landing it just minted. A mark names a pane by its index, and after a
   * splice the pane at that index is a different pane; carrying the marks
   * through the permutation would be this module keeping a second copy of
   * `./workspace.ts`'s arithmetic for the sake of a landing nobody is mid-way
   * through.
   *
   * A verb that changes neither — focus, a collapse, a divider dragged — answers
   * {@link asTheyWere}, which is how it says nothing: the same map back, and the
   * signal compares by identity, so no pane hears about it at all.
   *
   * AS A FUNCTION OF WHAT THEY WERE rather than as a value, which is two things
   * at once: no verb has to READ the signal it is about to write — a read is a
   * subscription to whoever calls the verb, and every one of these is a DOM
   * handler today only — and there is no fourth answer, `undefined`, meaning
   * whatever the last reader of this file assumed it meant.
   */
  const commit = (
    next: Workspace,
    how: "push" | "replace",
    apply: () => void,
  ): void => {
    const href = hrefOfWorkspace(next)
    if (how === "push") {
      currentKey = mintKey()
      history.pushState(stamp(currentKey), "", href)
    } else {
      history.replaceState(stamp(keyIn(history.state) ?? mintKey()), "", href)
    }
    // ONE PROPAGATION, not two: the address, the landings and the workspace are
    // written together and land in the same flush, rather than waking every
    // pane's landing memo on the first write and everything drawn from the
    // workspace on the second.
    apply()
    if (how === "push") {
      // A page you asked for, so: the top. Always, even when the address
      // names a place inside the page — see the long argument this
      // replaced in the one-pane router. A split's columns are the
      // scrollports (`SHELL_SPLIT`, `./pane/Panes.tsx`); the window cannot
      // move there, and a `.html` preview's landing scrolls the column
      // itself (`olai-plugin-hypertext`’s `browser/Hypertext.tsx`). Sending the window to the top
      // is the lone-page kindness it always was.
      scroll.toTop()
    }
  }

  /** Land on the entry a traversal reached: the page the reader left there. */
  const arrive = (target: string): void => {
    currentKey = target
    // NOBODY IS OWED AN ARRIVAL ON THE WAY BACK, in any pane: a browser applies
    // a hash when you follow a link and does not re-apply it when you come back
    // to that entry — what it owes you then is the position you left, which is
    // the scroll memory's. One statement about the whole address, because a
    // `popstate` IS one: every pane on it is the pane the reader left — and it
    // is said ABOUT the pages this address names, so a plugin claiming one of
    // them afterwards is still an arrival nobody has had (`./landing.ts`).
    const next = workspaceOf(routing, here())
    setLandings(nowhere(next))
    setWorkspace(next)
    // ...AND THE PLACE IS PUT BACK ON THE PAGE THAT ARRIVED, which is what
    // the drain above this line is for: a write lands on the microtask now,
    // so without it the restore measures — and scrolls — the page being LEFT,
    // and the swap that follows collapses the document under it (a window
    // clamps its scroll to the height it has at that instant, and an outline
    // that has not drawn a row yet is one screen tall). The arriving page may
    // still be short of the place, which is the clamp `./scroll.ts` keeps
    // asking through; what it may not be is the page before it.
    flush()
    scroll.restore(nameHere())
  }

  const onPopState = () => {
    const target = keyIn(history.state)
    if (target === undefined || target === currentKey) {
      // THE ADDRESS BAR, MOVING INSIDE THIS DOCUMENT — a fragment arrived
      // hand-carried, or the very address on screen was asked for again.
      // That is an ARRIVAL the way the first paint is one (the browser's
      // own hashjump answers nothing here: a row is a place in a tree, not
      // an element id), so the address gets its landing minted the way the
      // first paint mints it, and where it lands is the act's to spend — a
      // reload of this URL would owe exactly that. The scroll memory's "the
      // position you left" belongs to entries, and none was traversed to.
      const next = workspaceOf(routing, here())
      currentKey = nameHere()
      if (isLone(next) && first.revealVisible(focusedRoute(next))) return
      setLandings(landingsOf(next))
      setWorkspace(next)
      return
    }
    arrive(target)
  }
  addEventListener("popstate", onPopState)
  onCleanup(() => removeEventListener("popstate", onPopState))

  const makeLane = (seed: Workspace): Live => {
    return runWithOwner(owner, () => createRoot(dispose => {
      const state = createLane(seed, { goTo: (found, open) => goTo(found, open) },
        drawn, (next, how, apply) => commit(next, how, apply), here())
      const result: Live = { ...state, dispose }
      return result
    }))
  }
  // THE ONE LANE: the window's own workspace and history.
  first = makeLane(workspaceOf(routing, here()))
  const lanes = createMemo(() => [first.value])
  onCleanup(() => first.dispose())
  /**
   * AN ADDRESS THAT HANDS ITS READER OVER SHOWS THE PAGE IT HANDED THEM TO.
   *
   * A claim may answer with another page (`./routes.ts`'s `answersWith`): the
   * reader asked for `/agenda` and what is drawn is the Now page's Agenda
   * part. Without this the bar would keep saying `/agenda` over somebody
   * else's page — a link copied out of it would mean the old thing, and the
   * page itself could not tell a reader where it is.
   *
   * AN EFFECT rather than a line in `here()`, because the answer
   * depends on which rows are MOUNTED: at the first paint no tenant has
   * claimed anything, so the address answers for itself, and the hand-over
   * only exists once both the claim and the page it names are served. This
   * wakes when the roster does and asks again.
   *
   * A REPLACE: the hand-over is not a place anybody went, so Back from here
   * is wherever the reader was before the old address. THE ADDRESS IS ALL IT
   * WRITES — the pane is already drawing the answer, its route being its own
   * address read under the claim table and that reading IS the hand-over
   * (`./pane/state.ts`). Writing the pane's address here would be an effect
   * relaying what a memo derives, which is the tear that rule is about.
   *
   * One page at a time, which is the only address a claim can answer for: a
   * split's address names its panes, and `answeredBy` recognises no claim in
   * one.
   */
  createEffect(() => routing.answeredBy(here()), (answered) => {
    if (answered === undefined) return
    history.replaceState(stamp(keyIn(history.state) ?? mintKey()), "", answered)
  })
  const current = (): Lane => first.value
  const now = (): Lane => first.value
  // THE ONE RULE (`./places.ts`), asked of the window's own panes.
  const goTo: NavigationRouter["goTo"] = (found, open) => { goToPlace({ here: now() }, found, open) }
  return {
    goTo,
    drawContent(shown) {
      const row = { shown }
      setContentVisibility(rows => [...rows, row])
      return () => setContentVisibility(rows => rows.filter(one => one !== row))
    },
    lanes,
    routes: routing,
    workspace,
    panes: createMemo(() => current().panes()),
    focusIndex: createMemo(() => current().focusIndex()),
    split: createMemo(() => current().split()),
    route: createMemo(() => current().route()),
    info: index => current().info(index),
    focused: createMemo(() => current().focused()),
    report: (index, info) => now().report(index, info),
    shown: () => true,
    landing: index => current().landing(index),
    landed: (...args) => now().landed(...args),
    go: (...args) => now().go(...args),
    revealState: index => current().revealState(index),
    goIn: (...args) => now().goIn(...args),
    replace: (...args) => now().replace(...args),
    replaceIn: (...args) => now().replaceIn(...args),
    open: (...args) => now().open(...args),
    openWorkspaceRight: (...args) => now().openWorkspaceRight(...args),
    openRight: (...args) => now().openRight(...args),
    close: (...args) => now().close(...args),
    focus: (...args) => now().focus(...args),
    stepFocus: (...args) => now().stepFocus(...args),
    collapse: (...args) => now().collapse(...args),
    expand: (...args) => now().expand(...args),
    resize: (...args) => now().resize(...args),
    reorder: (...args) => now().reorder(...args),
  }
}

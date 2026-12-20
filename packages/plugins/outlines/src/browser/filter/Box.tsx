/**
 * The filter box, composed for a host that is not a pane.
 *
 * `../PageView.tsx` composes these same three pieces for the page a pane
 * draws, and it threads two more facts through them that only a pane has: this
 * reader's done-preference, and the join between the page reading and the
 * narrowing reading when a NAVIGATION is in flight. A host that draws one
 * thing on a page somebody is already standing on has neither — it never
 * navigates, and its rows are not a tree a preference hides finished work in —
 * so what is left is this, and the box, the grammar, the counts and the
 * sentence they are said in are the same files either way.
 *
 * WHICH QUESTION IS ASKED is the host's page request, and the answer is spent
 * only where it is about that page ({@link together}) — the same rule the pane
 * keeps, kept here because an answer is a set of ids and ids from another page
 * take every row off this one.
 */
import { parseFilter, samePageRequest } from "@olai/format"
import { createMemo } from "solid-js"

import type { FilterBoxProps } from "../../contracts/filter-box.ts"
import { useToday } from "../clock.ts"
import { samePage } from "../routing.ts"
import { useHereRoute } from "olai-plugin-navigation/routing"
import { createAsked } from "./asking.ts"
import { FilterBar } from "./FilterBar.tsx"
import { NarrowedProvider } from "./narrowed.tsx"
import { createNarrowing } from "./narrowing.ts"

export function FilterBox(props: FilterBoxProps) {
  const today = useToday()
  const route = useHereRoute()
  /** WHERE THE READER IS, held across every edit of the box — what tells a
   *  settle (somebody typing) from an address that arrived already narrowed
   *  (`./asking.ts`'s `opened`). */
  const opened = createMemo(route, { equals: samePage, name: "box.opened" })
  const query = createMemo(() => parseFilter(props.text(), today()), { name: "box.query" })
  const asked = createAsked({ query, text: props.text, page: props.page, opened })
  /** Is the answer in hand about the page being drawn? */
  const together = createMemo(() => {
    const drawing = props.page()
    const answered = asked.about()
    return drawing !== null && answered !== null && samePageRequest(drawing, answered)
  })
  const narrowing = createNarrowing({
    query,
    text: props.text,
    // Nothing is hidden before the query runs: the one hider there is belongs
    // to a tree page's own preference, and this host draws no tree.
    all: props.held,
    visible: props.held,
    matched: () => (together() ? asked.matched() : undefined),
    answering: () => (together() ? asked.answering() : null),
  })
  return (
    <NarrowedProvider narrowed={narrowing}>
      <FilterBar narrowing={narrowing} asked={asked} onType={props.onType} doneAt={undefined} />
      {props.body(narrowing.drawn)}
    </NarrowedProvider>
  )
}

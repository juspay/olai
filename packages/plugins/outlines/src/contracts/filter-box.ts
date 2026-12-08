/**
 * THE BOX THAT NARROWS A PAGE, OFFERED TO WHOEVER DRAWS ONE.
 *
 * `./filter.tsx` next door hands out the READING a narrowed page carries; this
 * hands out the BOX itself — the input, its clear cross, the grammar's hint,
 * the refusals and the one line that says `3 of 41` or `No matches of 57`. It
 * is a LOCATION rather than a component export for the reason `datedRows` is
 * one (`../index.ts`): the box is drawn out of this row's own activation, over
 * this row's own wire, so a consumer that imported the component would be
 * reaching into another activation's state and would draw a dead box with the
 * outlines row switched off. Nothing is contributed then, and a host that
 * finds the seat empty simply draws no box.
 *
 * WHAT A HOST BRINGS is the page it draws and where its filter lives; the box
 * asks the server which nodes that query selects, and hands the host back the
 * same page with the rows the query took out of it. So the Agenda part on the
 * Now page narrows by exactly the rule an outline page narrows by, counts in
 * the same words, and nothing about either is written down twice.
 */
import { location } from "@olai/plugin-api/contracts"

import type { PageRequest } from "@olai/format"
import type { JSX } from "@solidjs/web"

import type { Drawn } from "./page.ts"

export interface FilterBoxProps {
  /**
   * WHICH PAGE these words narrow — the server is asked about this page and
   * no other, so a filter typed in one box cannot take rows off a second
   * thing on the same screen. `null` while the host has nothing to narrow.
   */
  readonly page: () => PageRequest | null
  /** What is in the box — the host's own address, verbatim. */
  readonly text: () => string
  /** ...and where a keystroke goes. The host writes it into its address, so a
   *  narrowed thing is a link and Back leaves the filter. */
  readonly onType: (text: string) => void
  /** What the host draws with nothing taken out of it: the denominator the
   *  count is measured against. */
  readonly held: () => Drawn
  /** The host's own drawing, handed the same page with the query applied. */
  readonly body: (drawn: () => Drawn) => JSX.Element
}

export const filterBox = location<(props: FilterBoxProps) => JSX.Element>("outlines.filter-box", "one")

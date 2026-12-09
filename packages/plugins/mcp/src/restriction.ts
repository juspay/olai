/**
 * ONE ANSWER FOR ONE QUESTION: may this call change anything at all?
 *
 * A restricted conversation's ticket and its tool door ask the same thing, and
 * they must answer with one rule — a door that opened for a plain read-only
 * chat because a turn was the person's would let it write notes while its
 * header promises it cannot. So the rule lives here, once, and both read it.
 *
 * It is the WRITTEN rule that matters most: only a chat that reads the lists
 * (`reads: "lists"`) has a turn that may change anything, and only while the
 * turn the call arrives in is the person's own. A plain `keeps` chat changes
 * nothing in any turn, and a turn olai started changes nothing in either.
 */
import type { Restricted } from "@olai/plugin-api/services"

export const opened = (held: Restricted | null): boolean =>
  held !== null && held.rule.reads === "lists" && held.person

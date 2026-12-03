/**
 * The multi-selection: which rows are picked, the gestures that pick them, and
 * the bulk verbs they answer to.
 *
 * ONE PAGE'S, like the caret it sits beside (`../edit/Editable.tsx` creates
 * both): a selection names places in the tree that is drawn, and carrying one
 * to another outline would be a set of keys about rows nobody is looking at.
 *
 * **A selection is not a caret, and the two are exclusive.** There is one draft
 * in this tab because there is one caret; picking rows puts the caret away, and
 * clicking into a row's title puts the selection away. That is Workflowy's own
 * model, and it is what lets the bulk keys be the row keys: `Tab` with rows
 * picked indents them, `Tab` with a caret in one indents that one, and nothing
 * has to decide which was meant.
 *
 * **Nothing here is a new op.** A bulk verb is the edit the single-row key
 * already sends, once per row, in the order that produces the shape asked for
 * (`./bulk.ts`) — which is exactly what an agent does when it is told to indent
 * three things. The consistency rule is kept by construction: a
 * gesture this face has that MCP does not would have needed a verb on the wire,
 * and there is none.
 *
 * **A refusal stops the run.** Half of an indent is a shape nobody asked for,
 * so the first write that comes back refused is the last one sent, and its
 * sentence — the ops layer's own — is what the bar says
 * ({@link ./SelectionBar.tsx}). The rows that did land stay landed, exactly as
 * they would have if a person had pressed the key once per row.
 *
 * **The keys follow the rows.** A place is a chain of ids, so a row that
 * indents is drawn at a different key the moment the file says so — and a
 * selection that held the old ones would go out on the frame that answered it.
 * A selected place that stops being drawn is looked up again by the record it
 * named, which is the rule the caret already follows (`../edit/editing.tsx`'s
 * `follow`).
 */

import type { Row } from "@olai/format"
import {
  type Accessor,
  createContext,
  createMemo,
  useContext,
} from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"

import { flatten, neighbour } from "../edit/order.ts"
import { selectionMemory } from "./memory.ts"
import type { Said } from "@olai/web/client/saying.ts"
import { useUndo } from "../edit/undoing.ts"
import { applyingAll } from "../writes.ts"
import { type Bulk, bulkEdits } from "./bulk.ts"
import { alongside, recordOf, spanning, topmost } from "./range.ts"

export interface Selection {
  /** The places picked, as `Row.key`s. Read by a row to tone itself; every
   *  other question is answered by a method here. */
  readonly has: (key: string) => boolean
  readonly keys: Accessor<ReadonlySet<string>>
  /** What a verb is asked of: the picked rows nothing else picked contains, in
   *  drawn order (`./range.ts`). Empty means nothing is selected. */
  readonly rows: Accessor<ReadonlyArray<Row>>
  /** Pick exactly this row, and make it the end every later extension is
   *  measured from. */
  readonly start: (key: string) => void
  /** Modifier-click: add this row, or take it back out. */
  readonly toggle: (key: string) => void
  /** Shift-click: everything between the anchor and this row. */
  readonly extend: (key: string) => void
  /** Drag-across: exactly this run, with the two ends the sweep gave it — where
   *  the pull began is the anchor a later shift-click measures from, and where
   *  it ended is the focus an arrow moves (`../drag/sweeping.ts`). It takes the
   *  KEYS rather than the two ends alone because the sweep has already walked
   *  the rows it crossed, and asking `spanning` for them again would be that
   *  walk a second time, per frame. */
  readonly across: (keys: Iterable<string>, from: string, to: string) => void
  /** Shift+arrow: one row further, in the direction pressed. */
  readonly grow: (by: 1 | -1) => void
  /** Shift+arrow FROM A CARET: this row and the next one along, as one pick.
   *
   *  {@link start} followed by {@link grow} is the same gesture spelled as two
   *  writes, and the second would read the ends the first has not published
   *  yet — a setter's value is readable after the flush, so the grow found no
   *  focus to measure from and the pick stayed one row (Solid 2's rule; the
   *  scenario is `dragdrop_multiselect.feature`'s "Shift+arrow leaves the
   *  caret and starts picking rows"). One verb, one write, both ends known
   *  here. */
  readonly pull: (from: string, by: 1 | -1) => void
  /** The ⌘A ladder: this row's siblings first, then every row on the page.
   *  `from` seeds it when there is nothing picked yet (the caret's row). */
  readonly widen: (from?: string) => void
  readonly clear: () => void
  /** Send a bulk verb. One edit per row, one at a time, stopping at the first
   *  refusal. */
  readonly run: (verb: Bulk) => void
  /** What the last run had to say — the ops layer's refusal, or a nudge from a
   *  write that landed. */
  readonly said: Accessor<Said | null>
  readonly say: (said: Said | null) => void
}

/** What nothing picked answers with — one array, so a page nobody has picked on
 *  hands the bar and the key listener the same reference every frame. */
const NOTHING_PICKED: ReadonlyArray<Row> = []

const SelectionContext = createContext<Selection>()

/** The page's selection. A throw outside the provider, for the reason
 *  `useEditor` throws: a row drawn outside an editable page has no selection to
 *  join, rather than an empty one. */
export const useSelection = (): Selection => useContext(SelectionContext)

export const SelectionProvider = SelectionContext

export const createSelection = (
  page: {
    readonly rows: Accessor<ReadonlyArray<Row>>
    readonly collapsed: Accessor<ReadonlySet<string>>
  },
  memory = selectionMemory(),
): Selection => {
  const [picked, setKeys] = memory.keys
  const [said, setSaid] = memory.said
  /** The two ends of the range gestures: where the selection was started, and
   *  which end an arrow or a shift-click moves. Held apart from `keys` because
   *  a modifier-click can leave a set no span describes, and the next
   *  shift-click still has to know where to measure from. */
  const [pickedAnchor, setAnchor] = memory.anchor
  const [pickedFocus, setFocus] = memory.focus
  const undo = useUndo()
  /** One bulk run at a time, and one edit at a time inside it — the editor's
   *  own queue, for the editor's own reason: each edit is judged against what
   *  the one before it did, and two in flight are two writes derived from a
   *  state neither can see. */
  const enqueue = memory.enqueue

  const drawn = (): ReadonlyArray<Row> => flatten(page.rows(), page.collapsed())

  const pick = (chosen: Iterable<string>, at: string | null, end: string | null) => {
    memory.widened = 0
    setKeys(new Set(chosen))
    setAnchor(at)
    setFocus(end)
    setSaid(null)
  }

  /**
   * The picked places, found again wherever their records are drawn now.
   *
   * The caret's rule at set size (`../edit/order.ts`'s `refound`): a bulk
   * indent redraws every row it moved under a new chain of ids, and a pick
   * still holding the old chain would go dark on the frame that proved it
   * worked.
   */
  // Each source pick starts a new selection. Subsequent frames relocate its
  // surviving records; a removed record stays removed even if it returns.
  type Located = { pick: ReadonlySet<string>; keys: ReadonlySet<string>; anchor: string | null; focus: string | null; rows: ReadonlyArray<Row> }
  const located = createMemo<Located>((previous) => {
    const pick = picked()
    const continuing = previous?.pick === pick
    const held = continuing ? previous.keys : pick
    const at = continuing ? previous.anchor : pickedAnchor()
    const end = continuing ? previous.focus : pickedFocus()
    if (held.size === 0 && at === null && end === null) return { pick, keys: held, anchor: null, focus: null, rows: NOTHING_PICKED }
    const rows = drawn()
    const places = new Set<string>(), records = new Map<string, string>()
    for (const row of rows) {
      places.add(row.key)
      if (!records.has(row.at.node.id)) records.set(row.at.node.id, row.key)
    }
    const find = (key: string | null) => key === null ? null : places.has(key) ? key : records.get(recordOf(key)) ?? null
    return { pick, keys: new Set([...held].flatMap(key => { const found = find(key); return found === null ? [] : [found] })),
      anchor: find(at), focus: find(end), rows }
  })
  const keys = createMemo(() => located().keys, {
    equals: (a, b) => a.size === b.size && [...a].every(key => b.has(key)),
  })
  const anchor = () => located().anchor
  const focus = () => located().focus



  /** A MEMO, because three readers ask for it and one of them is a window key
   *  listener: the bar draws it, the verbs are asked of it, and every keystroke
   *  on the page asks whether anything is picked at all. Recomputed only when
   *  the pick or the rows move.
   *
   *  EMPTY IS ANSWERED BEFORE THE WALK, for the relocation memo's reason and one
   *  more of its own: `topmost` over no keys is empty whatever the page holds,
   *  so flattening the tree to arrive there was a walk per frame on every page
   *  in the app — and it handed back a FRESH empty array each time, which woke
   *  the bar and the key listener for nothing. */
  const rows = createMemo<ReadonlyArray<Row>>(() =>
    keys().size === 0 ? NOTHING_PICKED : topmost(located().rows, keys())
  , {
    // ...AND BY WHAT IS IN IT: the walk above is over the rows as this frame
    // draws them, so a revision that moved nothing a pick holds still hands
    // back a fresh array of the very same rows — and the bar, the verbs and
    // the window key listener would all re-run for it (Solid says so,
    // UNSTABLE_MEMO_OUTPUT). The rows are the subscription's own objects, so
    // identity is what compares them.
    equals: (before, after) =>
      before.length === after.length && before.every((row, at) => row === after[at]),
    name: "pick.rows",
  })

  const run = async (verb: Bulk): Promise<void> => {
    const chosen = rows()
    if (chosen.length === 0) return
    setSaid(null)
    setSaid(await applyingAll(bulkEdits(verb, chosen), undo.record) ?? null)
  }

  return {
    has: createMembership(keys),
    keys,
    rows,
    start: (key) => pick([key], key, key),
    toggle: (key) => {
      const held = new Set(keys())
      if (held.has(key)) held.delete(key)
      else held.add(key)
      pick(held, key, key)
    },
    extend: (key) => {
      const at = anchor() ?? key
      pick(spanning(drawn(), at, key), at, key)
    },
    // The private verb, handed out: a sweep names the run and both its ends,
    // which is exactly what a pick IS — where the other gestures have to derive
    // one or both of those from the rows on screen first.
    across: pick,
    grow: (by) => {
      const end = focus() ?? anchor()
      if (end === null) return
      // ONE WALK for the two questions a grow asks of the page — which row is
      // next, and what lies between the anchor and it.
      const rows = drawn()
      const next = neighbour(rows, end, by)
      if (next === undefined) return
      const at = anchor() ?? end
      pick(spanning(rows, at, next.key), at, next.key)
    },
    pull: (from, by) => {
      const rows = drawn()
      const next = neighbour(rows, from, by)
      // The row the caret was in is picked either way: a pull off the last row
      // of the page takes that row and finds nothing beyond it.
      if (next === undefined) {
        pick([from], from, from)
        return
      }
      pick(spanning(rows, from, next.key), from, next.key)
    },
    widen: (from) => {
      const step = memory.widened
      const at = anchor() ?? from ?? null
      if (at === null) return
      const chosen = step === 0
        ? alongside(drawn(), at)
        : drawn().map((row) => row.key)
      pick(chosen, at, at)
      memory.widened = step + 1
    },
    clear: () => pick([], null, null),
    run: (verb) => enqueue(() => run(verb)),
    said,
    say: setSaid,
  }
}

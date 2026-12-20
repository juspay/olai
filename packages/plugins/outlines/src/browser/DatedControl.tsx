/**
 * WHAT A DATED ROW CAN DO, as one control a host hangs where it likes.
 *
 * `./DatedRow.tsx` draws the whole row — glyph, title, note, pills — with the
 * same menu door, catalog and panels wired into its own layout, where the
 * panels hang under the row and past its bullet. The Agenda part on the Now
 * page draws its rows with the widget kit's line of time, which owns the
 * title, the day and the pill and has ONE seat for something the host
 * supplies: this. The two differ in where the panels sit and in nothing else
 * — the verbs a row offers and the words a refusal is said in are
 * `./menu/actions.ts`'s, once, for both.
 *
 * THREE THINGS, because they are what a row collected from all over the set
 * has to say for itself and the kit's line cannot:
 *
 *   - IT CANNOT START YET — the mark column's waiting face, with the ids it
 *     waits on, exactly as `./Glyph.tsx` draws it. A row that is late AND
 *     blocked says both: being blocked is a second fact about a node and never
 *     a replacement for the first.
 *   - IT COMES ROUND AGAIN — the repeat rule, verbatim, in the same badge a
 *     tree row and a day's page wear (`./RepeatBadge.tsx`). Read-only, with no
 *     picker on it, because a line of time is a QUERY over the whole set: the
 *     write is in the `•••` beside it, as it is on a day's page.
 *   - THE `•••`, through the same two doors every row has (the dots on a
 *     pointer device, a finger held on the row on a phone — `./menu/door.ts`)
 *     and the same catalog asked of the same node
 *     (`./menu/actions.ts`'s `subjectMenuActions`).
 *
 * THE HOST'S ROW ELEMENT is handed in rather than found, because the phone's
 * door is a press on the ROW and the panel hangs off it: a control that went
 * looking for its own container by class name would be reaching out of its
 * subtree and into the drawing of whatever drew it.
 *
 * That element is also what this control FILES in the pane's row index
 * (`./row-elements.ts`), and what it marks when the row is the selected one.
 * Both are about the node rather than about the drawing, and both are the
 * reason a press on a link to a row on this page lands on that row where it
 * stands instead of opening the outline it lives in (`./focus.ts`'s
 * `revealNode`): a page that drew rows and filed none would be telling
 * navigation it holds nothing.
 *
 * THE READING THE ROW CAME OUT OF is the HOST'S to provide, around everything
 * it draws (`../index.ts`'s `pageReadings`): what the ids this node points at
 * are CALLED is the one thing the `•••`'s **Wait for…** panel needs and an
 * entry cannot say, and a table derived per row would copy every name for
 * every row. A pane provides the same contexts to its own descendants
 * (`./reading.tsx`), so the panel draws the same either way.
 */
import { TESTID } from "olai-plugin-outlines/testids"
import type { DayEntry } from "@olai/format"
import { type Accessor, createEffect, onCleanup, Show } from "solid-js"

import { WITHIN } from "@olai/web/client/layer.ts"
import { Face } from "@olai/web/client/marks.tsx"
import { useGo, useRouter } from "olai-plugin-navigation/routing"

import { HANGING_MENU } from "@olai/ui-primitives/touch.ts"
import { createRowForm } from "./date/memory.tsx"
import { createDatePicking } from "./date/picking.tsx"
import { createEdgeEditing } from "./edges/editing.tsx"
import { useUndo } from "./edit/undoing.ts"
import { subjectMenuActions } from "./menu/actions.ts"
import { createMenuDoor } from "./menu/door.ts"
import { NodeMenu } from "./menu/NodeMenu.tsx"
import { subjectOfSituated } from "./menu/verbs.ts"
import { RepeatBadge } from "./RepeatBadge.tsx"
import { useRowElement } from "./row-elements.ts"
import { useFocused } from "./focus.ts"

/**
 * WHAT THIS CONTROL NEEDS OF THE ROW IT IS HUNG ON, as classes it writes onto
 * the element the host handed it.
 *
 * `group/row` is what the `•••` is revealed by — one hand over the row, one
 * `•••` (`@olai/ui-primitives`' `MENU_REVEAL`) — and a tree row spells it on
 * the box that holds both. `relative` is the box this control's panels hang
 * off: a picker positioned against whatever ancestor happened to be
 * positioned would open somewhere else on the page.
 */
const ROW_MARKS = ["group/row", "relative"]

export function DatedControl(props: {
  readonly dated: DayEntry
  /** The element the host drew this row as — what a finger is held on, and
   *  what the panel hangs off. */
  readonly row: Accessor<HTMLElement | undefined>
}) {
  const node = () => props.dated.shows.node
  const blocked = () => props.dated.blocked
  const menu = createMenuDoor()
  /** The drafts of this row's panels, owned by the row: a row rescheduled off
   *  this day takes its closed picker with it (`./date/memory.tsx`). */
  const forms = createRowForm()
  const dates = createDatePicking(node, forms)
  const edges = createEdgeEditing(node, forms.edges)
  // Read at setup, in this control's own owner, for the reason the tree row
  // reads them there (`./Tree.tsx`): a context is resolved against the owner a
  // component was created under, and a press is not one.
  const go = useGo()
  const routes = useRouter().routes
  const undo = useUndo()
  /**
   * THIS ROW IN THE PANE'S INDEX, which is how a press LANDS on it.
   *
   * A link to a node the pane already draws selects that row where it stands
   * rather than opening the node's outline (`./focus.ts`'s `revealNode`, asked
   * by navigation's reveal), and the index is what "already draws" means. A
   * host that drew rows and filed none would be telling the pane it holds
   * nothing: every link, permalink and address-bar reveal to a row on the
   * screen would navigate away from the page it is already on.
   *
   * Filed under the node's id twice — as the record and as what is shown —
   * because a row collected from all over the set is a record and no
   * placement, which is the same pair `./DatedRow.tsx` files.
   */
  const filed = useRowElement(() => node().id, () => node().id)
  /** ...and whether this row is the one so selected — said on the host's row,
   *  in the spelling a dated row's own line says it in. */
  const isFocused = useFocused()

  // THE PHONE'S DOOR, on the host's row — and the two things a POINTER needs
  // of that row, which the kit's line cannot spell: it is the hover group the
  // `•••` is revealed by (`MENU_REVEAL`'s `group-hover/row`) and the box this
  // control's panels hang off. Both are this row's own vocabulary, written
  // onto the element the host handed over, which is the seam the kit offers
  // for exactly this; the kit stays free of either app's classes.
  //
  // AN EFFECT rather than a ref, because the element arrives when the host
  // has drawn it.
  //
  // THE CLEANUP IS TAKEN AT SETUP, not inside the effect: an effect's body is
  // not an owner, so `onCleanup` called in there belongs to whatever happened
  // to be running and is a diagnostic in development. What the effect does
  // instead is MOVE what it put on the row — off the element the last run
  // marked, onto this one — and the one cleanup below takes the last of them
  // off with this control, so a row that left takes its gesture with it.
  let attached: HTMLElement | undefined
  const unhook = (): void => {
    if (attached === undefined) return
    attached.removeEventListener("pointerdown", menu.hold.onPointerDown)
    attached.removeEventListener("contextmenu", menu.hold.onContextMenu)
    attached.classList.remove(...ROW_MARKS)
    attached.removeAttribute("data-active")
    attached = undefined
  }
  onCleanup(unhook)
  createEffect(props.row, (line) => {
    unhook()
    filed(line)
    if (line === undefined) return
    menu.line(line)
    line.addEventListener("pointerdown", menu.hold.onPointerDown)
    line.addEventListener("contextmenu", menu.hold.onContextMenu)
    line.classList.add(...ROW_MARKS)
    attached = line
  })
  // THIS IS THE ONE, said on the host's row: a reveal SELECTS a row, and a
  // reader who followed a link to it has to see which row they landed on. The
  // attribute rather than a class for the reason `./DatedRow.tsx` writes the
  // same one on its line — it is a fact about the row, not a treatment.
  createEffect(() => ({ line: props.row(), active: isFocused(node().id) }), ({ line, active }) => {
    if (line === undefined) return
    if (active) line.setAttribute("data-active", "")
    else line.removeAttribute("data-active")
  })

  return (
    <>
      {/* The waiting face, where the glyph would say it on a row that has one
          — the same testid and the same `data-face`, because "this cannot
          start yet" is one fact however the row round it is drawn. */}
      <Show when={blocked().length > 0}>
        <span class="relative shrink-0" data-testid={TESTID.blocked} aria-hidden="true">
          <span
            data-status={props.dated.status}
            data-face="waiting"
            data-blocked-by={blocked().map((one) => one.at.node.id).join(" ")}
          >
            <Face face="waiting" />
          </span>
        </span>
      </Show>
      {/* ...and that it comes round again, which the kit's line has no field
          for: the rule is a fact about the NODE, and a row drawn on the line
          of time says it where a row in its outline does. */}
      <Show when={node().repeat}>{(rule) => <RepeatBadge repeat={rule()} />}</Show>
      {/* The controls cluster is the row's GUTTER here, named so that the
          hover, the reveal and the menu a tree row's steps ask about are
          asked about the same way on the line of time: a row collected from
          all over the set is the same row. */}
      <div class={HANGING_MENU} data-testid={TESTID.nodeGutter}>
        {/* Built where it is READ, inside the open panel — Solid compiles a
            component prop to a getter, so no row nobody has opened a menu on
            walks the catalog. */}
        <NodeMenu
          door={menu}
          actions={subjectMenuActions({
            routes,
            subject: subjectOfSituated(props.dated),
            under: props.dated.under,
            go,
            record: undo.record,
            panels: {
              pickDate: dates.openDate,
              pickRepeat: dates.openRepeat,
              pickEdge: edges.open,
            },
          })}
        />
      </div>
      {/* The panels the `•••` opens, and whatever its writes came to. What
          the edge panel resolves the ids a node already points at against is
          the reading around this control — the host's, or the pane's. */}
      <dates.Panels class={`absolute left-0 top-full ${WITHIN.pop}`} />
      <Show when={edges.showing()}>
        <div class={`absolute left-0 top-full ${WITHIN.pop}`}>
          <edges.Panel />
        </div>
      </Show>
    </>
  )
}

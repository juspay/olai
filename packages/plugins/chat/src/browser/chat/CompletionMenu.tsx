/**
 * The completion over the message box — one list for both of the things the
 * composer completes.
 *
 * `/` offers the AGENT'S own commands (they arrive on the chat cell, so what
 * is offered is what that agent actually has and olai maintains no list of its
 * own to go stale) and `@` offers what the served directory holds under a word
 * — its files and its nodes, in two blocks under one cursor
 * ({@link ./naming.ts}). One component rather than two — three, now — for
 * `../complete/completing.tsx`'s reason one panel over:
 * they are one gesture — type a character, see a shortlist, walk it with the
 * arrows, press Enter — and two copies of the arrow keys is two chances for
 * the arrows to mean something slightly different depending on which character
 * opened the list. What differs between them is where the rows come from and
 * what taking one writes, and both of those are the composer's
 * ({@link ./Composer.tsx}).
 *
 * Keyboard first, because the whole point is not reaching for the mouse
 * mid-sentence: ↑/↓ select and walk, Enter takes a selected row, Tab completes,
 * Escape closes. Spaced name queries start unselected so Enter sends prose.
 * A click takes the row under the pointer.
 *
 * THE KEYS ARE NOT HERE and the selection is not either, which is the one
 * division worth naming: this list is mounted only while there are rows, so a
 * handler of its own went off the page with the row that emptied it — and the
 * next `Enter` in that same task reached the box and SENT the sentence
 * somebody was completing. Which row the keyboard is on is a fact about the
 * BOX, so the composer owns it and this draws what it decided
 * ({@link ./Composer.tsx}'s `selection`). What is left here is the list: its
 * rows, their blocks, the highlight and the click.
 */
import { TARGET } from "@olai/ui-primitives/touch.ts"
import { servedDirectory } from "../vault.ts"
import type { Place } from "olai-plugin-search/ui/place.ts"
import { PlaceLine } from "olai-plugin-search/ui/PlaceLine.tsx"
import { crumbMarks } from "../faces.ts"
import { createMemo, For, Show } from "solid-js"

import { WITHIN } from "@olai/web/client/layer.ts"
import { renderTitle, sameDrawing } from "@olai/markdown-ui/title.ts"
import { throughTable } from "@olai/markdown-ui/table.ts"
import { TitleHtml } from "@olai/markdown-ui/TitleHtml.tsx"
import { type Completing, requiresSelection } from "./completion.ts"
import type { Taking } from "@olai/web/client/settled.ts"
import { TESTID } from "../../testids.ts"

/**
 * One row. `value` is what taking it is ABOUT — a command's name, a file's
 * path, a node's id — and it is what a scenario names the row by; `label` and
 * `hint` are what a person reads.
 *
 * `take` is what CHOOSING it does, carried on the row rather than reported
 * back as an index — the arrangement `../complete/completing.tsx`'s `Choice`
 * uses, and for a reason the index shape got wrong. A pointer takes THE ROW IT
 * PRESSED: an index handed back to the composer is resolved against whatever
 * the list holds by then, and this list is re-derived while it is on screen —
 * a directory frame, an agent's commands arriving — so a press could land on
 * the row that moved into that position. The keyboard is the other way round
 * and stays an index by nature: the cursor IS a position, and Enter takes the
 * row the arrows are on.
 *
 * The menu still knows nothing about commands or files: a closure is opaque.
 */
export interface MenuRow {
  readonly value: string
  readonly label: string
  /**
   * The file the label's prose is written in, when it IS prose: a node row's
   *  label is a title, and a title draws its `#tags` styled in their own hues
   *  — the same HTML a tree row's is, through `../markdown/title.ts`.
   *  Absent for a command or a file path, which are spelled as they arrive.
   */
  readonly from?: string
  readonly hint?: string
  readonly place?: Place
  /**
   * WHICH BLOCK this row belongs to, if the list has more than one kind of row
   * in it — `files` and `nodes` under an `@` ({@link ./naming.ts}), nothing at
   * all under a `/`.
   *
   * Drawn as a word above the first row that says it, and only there: rows
   * arrive grouped, so a heading is "this row starts a block" rather than a
   * second list to keep aligned with the first. It is deliberately NOT a row of
   * its own — the cursor counts takeable things (`../search/cursor.ts` over
   * `rows.length`), and a list where ↓ sometimes lands on a label would be the
   * one thing this component exists to prevent: arrows that mean two things.
   */
  readonly section?: string
  readonly take: () => void
  /**
   * WHICH ANSWER THIS ROW CAME FROM, as the act of spending it —
   * `../settled.ts`'s `Taking`, read by its `spend`, which carries the
   * argument. It matters at this list because it is TWO BLOCKS under one
   * cursor: the served paths, up at once, and the nodes a round trip away
   * ({@link ./naming.ts}) — and a stale take here writes a node id into
   * somebody's sentence and arms it, where the other doors only navigate.
   *
   * A KEY asks it; a POINTER never does, which is the same line {@link take}
   * above is drawn on for a different reason.
   */
  readonly taking: Taking
}

/** A row's label: the real character, plus — for the rows whose label IS
 *  a title — what a title is drawn as. Kept its own component for the memo:
 *  the list re-derives on every keystroke, and `sameDrawing` is what keeps a
 *  title whose HTML has not moved from rewriting its own DOM
 *  (`../search/Result.tsx`, the same arrangement). */
function RowLabel(props: { readonly row: MenuRow }) {
  const drawing = createMemo(
    () => {
      const from = props.row.from
      return from === undefined
        ? undefined
        : throughTable(servedDirectory()?.asked, (claims) => renderTitle(claims, props.row.label, from, {
          // The row is a <button>: nested anchors are invalid markup, so a
          // markdown link in a title is unwrapped the way a search row's is.
          links: false,
        }))
    },
    {
      equals: (was, now) =>
        was === undefined || now === undefined
          ? was === now
          : sameDrawing(was, now),
    },
  )
  return (
    <Show
      when={drawing()}
      fallback={<span class="font-mono">{props.row.label}</span>}
    >
      {(drawn) => <TitleHtml drawing={drawn()} />}
    </Show>
  )
}

/** A section's heading in words a person reads. The section KEY stays what
 *  `./naming.ts` files it under (it is the `data-section` a test asks for);
 *  only what is drawn is said plainly. */
const SECTION_WORDS: Readonly<Record<string, string>> = { files: "Files", nodes: "Rows" }

export function CompletionMenu(props: {
  readonly completing: Completing | null
  readonly rows: ReadonlyArray<MenuRow>
  /**
   * WHICH QUERY the NODE half answers, when this is a name list — the same
   * `data-asked` every other search door publishes. Absent while the files
   * are up and the nodes have not arrived, and what makes "the file rows
   * held still while the server's rows landed" waitable rather than a
   * window a loaded runner closes before the next step looks.
   */
  readonly asked?: string
  /**
   * WHICH ROW the keyboard is on, or `null` for a list nobody has selected a
   * row of — the composer's own answer ({@link ./Composer.tsx}'s `selection`),
   * drawn here as the highlight and said at the foot of the list.
   */
  readonly selected: number | null
}) {
  return (
    // `WITHIN.pop`, and it STAYS in this panel. A chat page is already a
    // stacking context at {@link LAYER.page}, above every sticky section
    // heading (`../layer.ts`). Portalling this list to the document at
    // `z-3` would put it UNDER the page; raising it to a page layer would
    // be answering a question this list is not asked. The `•••` menu's
    // portal is the escape for overlays that live IN the outline.
    <ul
      class={`absolute bottom-full left-2 right-2 ${WITHIN.pop} mb-1 max-h-64 list-none overflow-y-auto rounded-surface border border-rule/60 bg-panel p-1 shadow-raised`}
      data-testid={TESTID.chatCompletion}
      data-kind={props.completing?.kind}
      data-asked={props.asked}
    >
      {/* NON-KEYED rather than keyed by identity, which is
          `../search/Shortlist.tsx`'s rule over the identical rows: they are
          positional — the cursor above walks them by index, and the section
          heading is a comparison with the row ABOVE — and there are at most
          eight. What it costs here is the list's own shape: the composer
          answers it TWICE, the paths at once and the nodes a round trip later,
          so by reference the file rows a reader was already looking at were
          rebuilt the moment the second half landed beside them. */}
      <For each={props.rows} keyed={false}>
        {(row, index) => (
          <>
            {/* The block's own word, over the row that opens it — which is
                any row whose section differs from the one above it, so a list
                of one kind (the `/` commands, whose rows carry none) draws no
                heading without being asked about. A `<li>` because a list's
                children are list items and a reader with a screen reader is
                told how many there are; not a cursor position, because it is a
                label rather than something to take. */}
            <Show when={row().section !== props.rows[index - 1]?.section}>
              <li
                class="px-2 pb-0.5 pt-1 text-caption uppercase tracking-wide text-muted"
                data-testid={TESTID.chatCompletionSection}
                data-section={row().section}
              >
                {SECTION_WORDS[row().section ?? ""] ?? row().section}
              </li>
            </Show>
            <li>
              <button
                type="button"
                class={["block w-full truncate rounded-control px-2 py-1 text-left text-label", TARGET, "md:min-h-0",
                  { "bg-rule": index === props.selected }]}
                data-testid={TESTID.chatCompletionRow}
                data-value={row().value}
                data-active={String(index === props.selected)}
                // THE ROW, not its position: see {@link MenuRow.take}.
                onClick={() => row().take()}
              >
                {/* The space between them is a real character as well as a
                    margin: what the eye reads as two words has to be two words
                    when the row is copied or read aloud, and `ml-2` is neither. */}
                <RowLabel row={row()} />{" "}
                <span class="ml-1 text-muted">{row().hint}</span>
                {" "}<Show when={row().place}>{place => <PlaceLine table={servedDirectory()?.asked} place={place()} faces={crumbMarks()} />}</Show>
              </button>
            </li>
          </>
        )}
      </For>
      <Show when={requiresSelection(props.completing)}>
        <li class="px-2 py-1 text-label text-muted">
          {props.selected !== null ? "Enter completes" : "↑/↓ select · Tab completes · Enter sends"}
        </li>
      </Show>
    </ul>
  )
}

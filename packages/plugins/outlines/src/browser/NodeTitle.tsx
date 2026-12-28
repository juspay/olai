/**
 * A title, printed.
 *
 * What the title becomes is decided once, in `./markdown/title.ts` — inline
 * markdown and `#tags` — so a tree row, a zoomed heading, a breadcrumb and a
 * see-link cannot disagree about either. This file is only the element that
 * hands that HTML to the page.
 *
 * A filtered page hands down the words it found the node by, and they are lit
 * inside whatever the title turns out to be — a word, a phrase, or the `#tag`
 * that was pressed. That is a fact about the PAGE rather than about the title,
 * which is why it arrives as a prop from the row rather than being read here:
 * the same title is drawn in a breadcrumb and a see-link, where there is no
 * query to have found anything.
 *
 * ## AND A TITLE THAT IS NOTHING BUT AN ADDRESS IS DRAWN AS THE PAGE IT NAMES
 *
 * A title that IS an address — `/orchestrator/orchestrator.olai` — is drawn as
 * the page it names, because storing a name beside the address would be
 * storing a copy of a fact the set already holds. A title is rendered at view
 * time — markdown is, tags are — and an address is one more reading of the
 * same string, so it is decided here where every title is decided and no page
 * has a case of its own.
 *
 * A TITLE WRITTEN AS ONE MARKDOWN LINK to an address is the same face with a
 * name in it: `[Kitchen project](/#abc123)` draws *Kitchen project* and
 * pressing it opens `/#abc123`. It stays an ANCHOR because it was written as a
 * link; what it gains is the mark and the query beside it, and what it loses is
 * being drawn by the markdown pipeline, which for one link and nothing else was
 * a round trip through a chunk to arrive at the same words (before the chunk
 * lands, that title draws its raw source, briefly, on every first paint).
 *
 * The EDITOR is untouched and is the other half of the answer: a click on the
 * line opens it, and what it shows is the SOURCE — the title exactly as it is
 * stored — the same trade every markdown title already makes. So the face is
 * what you read and the address is what you edit. On a NAMED face the label
 * itself is the link, so the press that edits is anywhere else on the line;
 * `../Tree.tsx`'s `clickTitle` is what keeps those two presses apart.
 */
import { servedDirectory } from "./vault.ts"
import { createEffect, createMemo, Show } from "solid-js"

import { shownIn } from "olai-plugin-navigation/address/address.ts"
import { targetIn, targetFace } from "./routing.ts"
import { Face } from "olai-plugin-navigation/address/Face.tsx"
import { useNames } from "./reading.tsx"
import { renderTitle, sameDrawing } from "@olai/markdown-ui/title.ts"
import { throughTable } from "@olai/markdown-ui/table.ts"
import { TitleHtml } from "@olai/markdown-ui/TitleHtml.tsx"
import { mayHoldWikilink } from "@olai/prose/wikilink.ts"

export function NodeTitle(props: {
  readonly title: string
  /** The file the title is written in — an outline, for a node. Relative
   *  pictures in a title (rare) resolve against it, same contract as a note. */
  readonly from: string
  /** When false, markdown links are unwrapped so this title can sit inside an
   *  existing `<a>` (breadcrumb, see-ref) without nesting anchors. Default
   *  true — tree rows and zoomed headings keep their links. */
  readonly links?: boolean
  /** Let address-shaped titles wrap instead of abbreviating their face. */
  readonly wrap?: boolean
  /** The words a filter found this node by, lit where they sit
   *  (`./filter/lit.ts`) — absent on every title an unfiltered page draws, and
   *  on every title drawn for a row the query did not select. */
  readonly needles?: ReadonlyArray<string>
  /** Told when what this title DRAWS changes after it was first drawn: the raw
   *  source giving way to its markdown on a first paint, an edit landing, the
   *  page an address names arriving. A box clamped at its fold may not resize
   *  when that happens, and the fold has to be read again
   *  (`./tall.tsx`). Not told about the first drawing, which the fold's
   *  observer already reads when it starts watching. */
  readonly onDrawn?: () => void
}) {
  const names = useNames()
  /** The place this title names, for the titles that name one. Cheap for every
   *  other title in the directory: the test short-circuits on the first
   *  character (`./address/address.ts`). */
  const address = createMemo(() => targetIn(props.title))
  /** The drawing, and NOT a fresh identity per recompute: a filtered page
   *  re-runs this memo on every keystroke, and a title whose HTML has not
   *  changed must not push a new value through to the element — which is what
   *  a memo over an object does by default (`===`). */
  const drawing = createMemo(
    () => {
      // Only a title with a wikilink asks the directory what it holds, so a
      // file arriving re-draws the rows that name one and no others.
      const names = mayHoldWikilink(props.title) ? servedDirectory()?.names() : undefined
      return throughTable(servedDirectory()?.asked, (claims) => renderTitle(claims, props.title, props.from, {
        links: props.links,
        needles: props.needles,
        ...(names === undefined ? {} : { names }),
      }))
    },
    { equals: sameDrawing },
  )
  /** Calls `onDrawn` after each change of `drawn` and never for its first
   *  value, after the change is on the page — an effect runs once the DOM it
   *  depends on is written. Made only where somebody asked to be told. */
  const tellChanges = (drawn: () => unknown) => {
    const told = props.onDrawn
    if (told === undefined) return
    let first = true
    createEffect(drawn, () => {
      if (first) first = false
      else told()
    })
  }
  tellChanges(() => address() === undefined ? drawing() : address())
  return (
    <Show when={address()} fallback={<TitleHtml drawing={drawing()} />}>
      {(target) => {
        /** WHAT THIS FACE SAYS AND WHAT IT MAY BE, from the one reading both
         *  faces make of a title (`./address/address.ts`) — and the set's half
         *  of it read off the names this PAGE was sent with (`./reading.tsx`).
         *  It was a lookup in the tab's own copy of the vault until PR 10 of
         *  `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md`; it is answered by the
         *  server now, on the reading of the page the row is drawn in. */
        const face = createMemo(() =>
          targetFace(props.title, target(), route => shownIn(names(), route))
        )
        tellChanges(() => face().name)
        return (
          // The needles are deliberately not carried into a face: what a filter
          // lights is where a WORD sits in the words somebody wrote, and this
          // title's words are the set's rather than the file's. The row is still
          // drawn, and still says it is a match in the ways that are about the
          // row (`./filter/why.ts`).
          <span class="flex min-w-0 flex-1 items-center gap-1.5">
            <Face
              target={target()}
              name={face().name}
              wrap={props.wrap}
              // A WRITTEN name is what may be pressed, and whether this caller
              // may hold an anchor at all is its own half of that answer.
              pressable={face().written && props.links !== false}
            />
          </span>
        )
      }}
    </Show>
  )
}

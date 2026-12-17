import { usePaneId } from "olai-plugin-navigation/routing"
/** Markdown's page and editor. The path keys its draft; leaving another
 * capability does not dispose it. Properties and referrers use the metadata
 * reading, while the editor holds the current body as its write baseline. */
import { useDocumentReading } from "../reading.tsx"
import { servedDirectory } from "../vault.ts"
import { TESTID } from "olai-plugin-markdown/testids"
import { bodyKind, type Custom } from "@olai/format"
import { createMemo, createSignal, For, Show } from "solid-js"
import { only } from "@olai/web/client/narrow.ts"
import { createWide, PageWideContext } from "@olai/ui-primitives/wide.ts"
import { marginSaid } from "@olai/markdown-ui/ReferrersSection.tsx"
import { QUIET_WORD } from "@olai/web/client/pill.ts"

import { DeleteFile } from "../files.tsx"
import { Properties } from "../Properties.tsx"
import { NoteLine } from "../NoteLine.tsx"

import { DocEditor } from "./DocEditor.tsx"
import { Referrers } from "./Referrers.tsx"
import { isServed, useDocument, useDocumentEditor } from "./documents.tsx"
import { Rendered } from "./Rendered.tsx"
import { consumeMinted } from "./minted.ts"
import { referrersMemory } from "../memory.ts"
import { noteFeet, noteHeads, noteMargins, noteMarginHolds } from "../faces.ts"

import { useRouter } from "olai-plugin-navigation/routing"
import { seekPressedTag } from "../tags.ts"

/**
 * A document page is a page OF A FILE, and this is what makes that true.
 *
 * KEYED, on the path and pane: without it, going from
 * one document to another is not a mount at all. The route's arm is a `<Match>`
 * whose condition is an object, and Solid compares those as booleans
 * (`!a === !b`), so the arm stays true across `/a.md` → `/b.md` and the
 * page below simply takes a new `file` prop. Everything {@link OneDocument}
 * decides ONCE — whether this document was just minted (and so opens editing),
 * and, through {@link DocEditor}, which file a draft and its `was` belong to —
 * would then be a decision about the file you have stopped reading. The second
 * of those is the sharp one: a draft that followed its typist onto another
 * document could be saved over it, and where the two texts happen to match
 * (two empty notes, two copies of one file) the `was` guard would let it.
 *
 * Phone tabs can reuse this component for the same file in another pane.
 * That pane has its own draft, so the pane is part of the identity too.
 * A different path or pane is a different editor. It is
 * keyed HERE rather than at the router's arm because it is this component's own
 * invariant: a caller that forgot would put the bug back, and callers should
 * not have to know. Same spelling as ./Toc.tsx one level down, for the same
 * reason and against the same defect.
 */

export function DocumentPage(props: {
  readonly file: string
  /** The named facts the file writes about itself — the page reading's
   *  `props`, which is the face's, so this page draws them without fetching
   *  the body. Empty when the file wrote none. */
  readonly custom: Custom
}) {
  const here = usePaneId()
  const identity = createMemo(() => ({ file: props.file, pane: here() }), {
    equals: (a, b) => a.file === b.file && a.pane === b.pane,
  })
  return (
    <Show when={identity()} keyed>
      {({ file, pane }) => <OneDocument file={file} pane={pane} custom={props.custom} />}
    </Show>
  )
}

function OneDocument(props: { readonly file: string; readonly pane: string; readonly custom: Custom }) {
  const [nudge, setNudge] = createSignal<string | null>(null)
  const reading = useDocumentReading()
  const hasReferrers = () => {
    const shows = reading()?.shows
    return shows !== undefined && (only(shows, "document")?.referrers?.length ?? 0) > 0
  }
  // The body is the editor's baseline and the reading face's text.
  const served = useDocument(() => props.file)
  const router = useRouter()
  // THE PANE COMES DOWN WITH THE FILE, as one keyed identity (above). Both are
  // what this component is minted FOR, so neither is asked for here: a read in
  // this body is a value nothing can follow, and the one thing that could
  // change either of them is a different mount.
  //
  // A document somebody just minted opens EDITING, and that is the editor's
  // BIRTH rather than a write made while the page is being drawn. The note
  // from the creation affordance (`./minted.ts`) is a plain one-shot variable
  // — spent here, by the one page it names — and the editor this page asks
  // for is created open or not at all.
  const editor = useDocumentEditor(props.pane, props.file, consumeMinted(props.file))
  const editing = editor.editing
  const [root, setRoot] = createSignal<HTMLElement>()
  const wide = createWide(root, 56)


  return (
    <PageWideContext value={wide}>
    // A PRESS ON A TAG anywhere on the page — the body's, or a `tags:` chip
    // in the record above it — opens the palette searching for that tag
    // (`../tags.ts`).
    <section
      ref={setRoot}
      class={wide() ? "grid grid-cols-[minmax(0,1fr)_20rem] gap-6" : undefined}
      data-testid={TESTID.documentPage}
      data-file={props.file}
      data-tag-seek="true"
      onClick={seekPressedTag}
    >
      <div class={wide() ? "min-w-0" : "contents"}>
      <header class="mb-6">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h1 class="m-0 max-w-full break-all font-mono text-label tracking-tight text-muted">{props.file}</h1>
          {/* The control and the draft it opens read ONE value, so a page cannot
              offer an editor it has nothing to open: `served()` is both the
              condition here and the baseline below. The delete beside it reads
              the SAME condition — a file this page can EDIT is exactly a file
              the op's guards can judge (outlines get theirs beside Start, one
              page over), so neither control exists without the other. */}
          <Show when={isServed(served()) && !editing()}>
            {/* On narrow screens the controls get a full row and the
                confirmation wraps above its choices. The path and question
                must not push either choice outside the viewport. */}
            <div class="flex min-w-0 flex-1 basis-full flex-wrap items-baseline justify-end gap-2 sm:basis-auto">
              <button
                type="button"
                class={`${QUIET_WORD} cursor-pointer`}
                data-testid={TESTID.documentEdit}
                onClick={editor.open}
              >
                Edit
              </button>
              <DeleteFile file={props.file} />
            </div>
          </Show>
        </div>
        {/* THE ONE LINE ABOUT THIS NOTE AS A WHOLE — under the path and its
            verbs, over the record, which is where the page's own facts end
            and what somebody else has to say about the note begins. Whatever
            fills it is a tenant's (`../NoteLine.tsx`); this page knows the
            file and the name, and nothing about chats. */}
        <NoteLine file={props.file} />
        {/* THE RECORD, as the same run a node's own page draws — under the
            path, above the body. Hidden while editing, because the editor IS
            the YAML (and the prose), and two spellings of one block on one
            screen is the thing the drawer must not be. Honest absence when
            the file wrote none: the run draws nothing, like a row with no
            custom keys. */}
        <Show when={!editing()}>
          <Properties custom={props.custom} from={props.file} />
        </Show>
      </header>
      {/* WHAT OTHER PLUGINS HANG ABOVE THE TEXT — `document.page.head`, each
          face handed this note's path (../faces.ts). */}
      <For each={noteHeads()}>{(one) => { const Face = one.face; return <Face file={props.file} /> }}</For>
      {/* The face is drawn the moment the route resolves — the heading and the
          file's own rendering are one mount — and what it draws from is its own
          to ask for (./faces.tsx). A path the directory does not have never
          reaches this page: the page model answers that with its own screen
          (../page.ts). */}
      <Show
        when={editing() && isServed(served()) ? served() : undefined}
        fallback={
          <Rendered file={props.file} />
        }
      >
        {(body) => (
          <DocEditor
            file={props.file}
            served={body().text ?? ""}
            draft={editor.draft(body().text ?? "")}
            onDone={editor.close}
            onNudge={setNudge}
          />
        )}
      </Show>
      {/* WHO POINTS AT THIS FILE, under the body — the reverse reading a
          document could not have until it had a face (./Referrers.tsx). It is
          drawn whether the body has arrived or not, because it is a fact about
          the DIRECTORY rather than about what this file says: the faces are in
          hand from the first frame, and a section that waited on a body would
          be blank on exactly the saved page whose bytes never cross the
          wire. */}
      <Show when={nudge()}>{text => <div data-testid={TESTID.documentNudge} class="text-label text-alarm">{text()}</div>}</Show>
      <Show when={!wide()}>
        <Referrers file={props.file} reading={reading} table={servedDirectory()?.asked} href={router.routes.href} memory={referrersMemory.read()!} />
      </Show>
      {/* ...and under the text — `document.page.foot` stays at every width. */}
      <For each={noteFeet()}>{(one) => { const Face = one.face; return <Face file={props.file} /> }}</For>
      </div>
      <Show when={wide() && (noteMarginHolds(props.file) || hasReferrers())}>
        <aside
          aria-label="Margin"
          data-testid="page-margin"
          class="sticky top-[var(--height-chrome)] self-start overflow-y-auto" style={{ "max-height": "calc(100dvh - var(--height-chrome))" }}
        >
          <For each={noteMargins()}>{(one) => { const Face = one.face; return <Face file={props.file} /> }}</For>
          <Referrers file={props.file} reading={reading} table={servedDirectory()?.asked} href={router.routes.href} memory={referrersMemory.read()!} heading="Linked from" summary={marginSaid} />
        </aside>
      </Show>
    </section>
    </PageWideContext>
  )
}

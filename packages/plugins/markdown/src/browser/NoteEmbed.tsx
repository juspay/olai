/**
 * A NOTE DRAWN INSIDE ANOTHER — `![[Dog]]`, `![[Dog#Diet]]` or
 * `![[Dog#^fact1]]` alone on its line, on a document's page and in a day's
 * note: the other note's words in a box, under its name as a link.
 *
 * `@olai/markdown-ui`'s `Markdown` makes the place and mounts this into it
 * (`embeds`), once the embed's name finds a document; this file owns what is
 * drawn there, because the note's text is this plugin's to read
 * (`./document/documents.tsx`'s `useDocument`, which keeps it in step with the
 * disk, so an edit to the other note redraws the box).
 *
 * What is shown is the note's prose — its frontmatter taken off, so no
 * property chips — all of it, or the part a heading or a block id names, cut
 * by `@olai/prose`'s `section.ts`; a part that is not there is said so in
 * words. It is a block of its own: its ids are its own, a link in it is
 * resolved from the other note, and its headings are not this page's
 * contents.
 *
 * HOW DEEP: a note embedding itself, a loop of notes embedding each other,
 * and a fourth level down are each the link the embed would otherwise be —
 * {@link embedsWithin} declines them by the chain of files already open.
 */
import type { EmbedFace } from "@olai/markdown-ui/Markdown.tsx"
import { Markdown } from "@olai/markdown-ui/Markdown.tsx"
import { markdownReady } from "@olai/markdown-ui/chunk.ts"
import { notePart } from "@olai/markdown-ui/render.ts"
import { proseIn } from "@olai/prose/frontmatter.ts"
import { TESTID } from "olai-plugin-markdown/testids"
import { createMemo, Show } from "solid-js"

import { BodyRefused } from "./document/BodyRefused.tsx"
import { isServed, useDocument } from "./document/documents.tsx"
import { revisionOf, servedDirectory } from "./vault.ts"

/** How many notes down an embed is drawn; one further is the link. */
const DEEPEST = 3

/**
 * The drawing for each note an embed finds, from inside `chain` — the file
 * the embed is written in, and every note already drawn around it, outermost
 * first. A file already in the chain, or a chain already {@link DEEPEST}
 * notes deep, is declined, and stays a link.
 */
export const embedsWithin = (chain: ReadonlyArray<string>) => (file: string): EmbedFace | undefined =>
  chain.includes(file) || chain.length > DEEPEST
    ? undefined
    : (props) => <NoteEmbed file={file} fragments={props.fragments} href={props.href} words={props.words} chain={[...chain, file]} />

function NoteEmbed(props: {
  readonly file: string
  readonly fragments: ReadonlyArray<string>
  readonly href: string | undefined
  readonly words: string
  readonly chain: ReadonlyArray<string>
}) {
  const document = useDocument(() => props.file)
  const served = createMemo(() => { const entry = document(); return isServed(entry) ? entry : undefined })
  // Cut once the renderer is here: the cut reads the parse, which arrives
  // with it. Until then the box holds the name alone, as the rest of the page
  // holds its own source.
  const part = createMemo(() => {
    const entry = served()
    return entry === undefined || !markdownReady() ? undefined : notePart(proseIn(entry.text), props.fragments)
  })
  const shown = (): string | undefined => {
    const found = part()
    return found?.kind === "shown" ? found.text : undefined
  }
  const named = (): string => props.fragments.at(-1) ?? ""
  return (
    <section class="olai-embed" data-testid={TESTID.noteEmbed} data-file={props.file}>
      <a class="olai-embed-name" href={props.href}>{props.words}</a>
      <Show when={part()?.kind === "missing"}>
        <p class="text-muted" data-testid={TESTID.noteEmbedMissing}>
          {named().startsWith("^") ? `There is no block ${named()} in this note.` : `There is no heading “${named()}” in this note.`}
        </p>
      </Show>
      <Show when={shown() !== undefined}>
        <Markdown
          names={servedDirectory()?.names()}
          table={servedDirectory()?.asked}
          revision={revisionOf}
          source={shown() ?? ""}
          from={props.file}
          tags
          embeds={embedsWithin(props.chain)}
        />
      </Show>
      <Show when={document()?.refused}><BodyRefused /></Show>
    </section>
  )
}

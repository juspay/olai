/** Body-only document rendering, used by providers such as the journal. */
import { revisionOf, servedDirectory } from "./vault.ts"
import { TESTID } from "olai-plugin-markdown/testids"
import { proseIn } from "@olai/prose/frontmatter.ts"
import { createMemo, Show } from "solid-js"
import { Markdown } from "@olai/markdown-ui/Markdown.tsx"

import { isServed, useDocument } from "./document/documents.tsx"
import { BodyRefused } from "./document/BodyRefused.tsx"
import { seekPressedTag } from "./tags.ts"
import { embedsWithin } from "./NoteEmbed.tsx"
export function EmbeddedDocument(props: {readonly file: string}) {
  const document = useDocument(() => props.file)
  const served = createMemo(() => { const entry = document(); return isServed(entry) ? entry : undefined })
  // A PRESS ON A TAG in the note opens the palette searching for it, as on
  // the document's own page (`./tags.ts`).
  return <div data-tag-seek="true" onClick={seekPressedTag}>
    <Show when={served()}>{entry => <Markdown names={servedDirectory()?.names()} table={servedDirectory()?.asked} revision={revisionOf} source={proseIn(entry().text)} from={props.file} class="olai-md-compact" testid={TESTID.documentBody} tags embeds={embedsWithin([props.file])} />}</Show>
    <Show when={document()?.refused}><BodyRefused /></Show>
  </div>
}

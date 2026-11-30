import { createMemo, Show } from "solid-js"
import { Markdown } from "@olai/markdown-ui/Markdown.tsx"
import { proseIn } from "@olai/prose/frontmatter.ts"
import type { Route } from "olai-plugin-navigation/contract"
import { markdownReady } from "@olai/markdown-ui/chunk.ts"
import { outlineOf, landingId, renderMarkdown } from "@olai/markdown-ui/render.ts"
import { isServed, useDocument } from "./document/documents.tsx"
import { servedDirectory } from "./vault.ts"

/** Heading metadata comes from the shared rendering; Markdown alone slices
 * the excerpt and owns its decoration, waiting and failure states. A link to
 * a BLOCK (`#^fact1`) starts its card at the block, as one to a heading
 * starts at the heading. */
export function MarkdownLinkPreview(props: { readonly route: Route }) {
  // A Preview route is immutable for this mount; the document remains live.
  const address = props.route.kind === "at" && props.route.address?.kind !== "node" ? props.route.address : null
  const file = address?.path ?? ""
  const entry = useDocument(() => file)
  const text = () => { const body = entry(); return isServed(body) ? proseIn(body.text) : "" }
  const section = createMemo(() => {
    const body = entry()
    if (!isServed(body) || !markdownReady()) return undefined
    const at = address?.kind === "heading" ? landingId(proseIn(body.text), file, address.slug) : undefined
    if (address?.kind === "heading" && address.slug.startsWith("^")) {
      const directory = servedDirectory()
      const held = at !== undefined && renderMarkdown(directory?.claims(), text(), file, directory?.names()).includes(`id="${at}"`)
      return { at, missing: !held, title: `${file} > ${address.slug}` }
    }
    const found = at === undefined ? undefined : outlineOf(servedDirectory()?.claims(), text(), file).find(item => item.id === at)
    return { at, missing: at !== undefined && !found, title: found?.text.replace(/^#\s*/, "") ?? file }
  })
  const missing = () => servedDirectory()?.members().has(file) === false || section()?.missing
  return <>
    <div class="text-xs text-muted">{file}</div>
    <Show when={!missing()} fallback={<><strong>Nothing at {file}{address?.kind === "heading" ? `#${address.slug}` : ""}</strong><p class="text-sm text-muted">The document, heading or block is missing.</p></>}>
      <strong>{section()?.title ?? file}</strong>
      <Markdown claims={servedDirectory()?.claims()} names={servedDirectory()?.names()} from={file}
        source={text()} excerpt={{ at: section()?.at, blocks: 3 }}
        class="olai-md-compact max-h-56 overflow-hidden" />
      <Show when={!entry()}><p class="text-xs text-muted">Reading…</p></Show>
      <Show when={entry()?.refused}><p class="text-sm text-alarm">This document could not be read.</p></Show>
    </Show>
  </>
}

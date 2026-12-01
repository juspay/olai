import { unlinkStrayMarkers } from "./footnotes.ts"

/** Select sanitized rendered blocks without losing heading identity (including
 * duplicate slugs). Markdown still owns waiting, failure and link decoration.
 * A footnote's marker whose note was not selected keeps its number and loses
 * its link.
 *
 * `at` is an element id the excerpt starts from: a HEADING's, whose section
 * follows it up to the next heading of its level or higher, or a BLOCK's
 * (`^fact1`, `@olai/prose`'s `block.ts`), which starts the excerpt itself —
 * an item alone in its own list, when the block is one item of a list. An id
 * the rendering does not hold selects nothing. */
export function markdownExcerpt(html: string, excerpt: { readonly at?: string; readonly blocks: number }) {
  const template = document.createElement("template")
  template.innerHTML = html
  const found = excerpt.at === undefined ? undefined
    : [...template.content.querySelectorAll("[id]")].find(node => node.id === excerpt.at)
  if (excerpt.at !== undefined && !found) return ""
  const heading = found !== undefined && /^H[1-6]$/.test(found.tagName) ? found : undefined
  const nodes = [...template.content.children]
  const selected: Element[] = []
  let from = 0
  if (heading) from = nodes.indexOf(heading) + 1
  else if (found) {
    const top = nodes.find(node => node === found || node.contains(found)) as Element
    from = nodes.indexOf(top) + 1
    if (top === found) selected.push(found)
    else {
      // The block inside a list or a quote: drawn alone, in a copy of what
      // holds it, so an item is still an item.
      const holder = found.parentElement?.cloneNode(false) as Element
      holder.append(found)
      selected.push(holder)
    }
  }
  for (const node of nodes.slice(from)) {
    if (selected.length >= excerpt.blocks) break
    if (heading && /^H[1-6]$/.test(node.tagName) && node.tagName <= heading.tagName) break
    selected.push(node)
  }
  unlinkStrayMarkers(selected)
  return selected.map(node => node.outerHTML).join("")
}

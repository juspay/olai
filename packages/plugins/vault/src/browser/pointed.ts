/**
 * THE URL a page that draws by POINTING points at — the file on the media
 * route, at the revision it is at.
 *
 * Two faces draw that way and a third is about to: a picture is an `<img>`
 * (./Image.tsx) and a `.pdf` is an `<object>` (./Pdf.tsx), each handed the
 * file's own address and left to fetch it. What they share is not the element,
 * it is this one decision, and it was spelled twice before it had a name.
 *
 * THE REVISION IS IN THE URL, which is the whole of what there is to get wrong.
 * This app stays live: a file replaced on disk redraws the page showing it. A
 * page reuses a picture it already drew BY ITS ADDRESS, without asking anybody
 * — so a re-render with the same `src` is a request the browser never makes,
 * whatever the route said. The route says `no-cache` (`../http/media.ts`), so
 * every ask that is made is a re-check; the address moving is what makes the
 * ask. The head is the number that moves exactly when the file does
 * (`../served.tsx`), so the URL changes exactly when the bytes might have and
 * never on a frame that changed nothing else. Rendered markdown takes the same
 * number for the same reason (`@olai/markdown-ui`'s `Markdown.tsx`).
 *
 * A QUERY rather than a fragment or a path segment, because it must not change
 * WHICH FILE this names: the route cuts a query before it decodes a path
 * (`@olai/surface`'s `mediaPath`), so `art/shot.png` at revision 12 and the
 * bare `art/shot.png` are the same file to the server and two URLs to the
 * cache, which is exactly the split this wants. `mediaHref` spells it.
 *
 * BEFORE THE FIRST HEAD ARRIVES it is the bare address, and that is not a
 * placeholder: the file is at whatever revision it is at, the browser has
 * nothing cached for it on a first open, and adding a made-up number would
 * only mean a second fetch when the real one landed.
 */

import { mediaHref } from "@olai/surface"
import { type Accessor, createMemo } from "solid-js"


export const usePointed = (file: Accessor<string>, rev: Accessor<number | undefined>): Accessor<string> => {
  const pointed = createMemo<{ readonly file: string; readonly href: string }>((previous) => {
    const name = file()
    const at = rev()
    // A removed file loses its head before the page is replaced by the
    // missing-file view. Keep its last URL instead of fetching the bare path
    // again in that gap. A different file still gets its own initial URL.
    if (at === undefined && previous?.file === name) return previous
    return { file: name, href: mediaHref(name, at) }
  })
  return () => pointed().href
}

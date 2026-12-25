import { intentOf, mediaHref } from "@olai/surface"
/**
 * Markdown from a file, on the page — a note, a document, or the agent.
 *
 * Titles go through the same pipeline forced to phrasing content
 * (`renderTitle` → `renderToTree` in ./title.ts / ./render.ts), drawn by
 * `NodeTitle` rather than this component, because a title is not a block of
 * prose.
 *
 * The one component that hands full rendered HTML to `innerHTML`, so the
 * reason that is safe is written down once, wherever markdown appears:
 * ./render.ts sanitises, and everything it points at — a picture, a footnote,
 * a link into itself — has been narrowed to something this app is willing to
 * draw (./rewrite.ts).
 *
 * `from` is the file the markdown was written in, and it is required rather
 * than optional because a relative picture cannot be resolved without it. A
 * note's is its outline; a document's is itself; the agent's is the EMPTY
 * string, which resolves against the served directory itself — the agent was
 * started there, so that is what a relative path in what it says is relative
 * to, and there is no file to name because it did not write one.
 *
 * ## Before the pipeline arrives, and if it never does
 *
 * Mounting this is what RUNS the markdown machinery (./chunk.ts); the shell
 * has already fetched it. Until it lands, what is on the page is the file's
 * own text, set `pre-wrap` so its lines are its lines — and BLURRED out of
 * legibility, swept, by the one rule every waiting surface wears
 * (`[data-markdown="waiting"]` in ../styles.css).
 *
 * The text is what makes that honest. The box is the size the real characters
 * make, so the swap is a de-blur and the block itself moves nowhere; a
 * skeleton of invented gray bars would be a guess at a height, and a spinner
 * or a blank would be neither the shape nor the words. What no reader gets is
 * a frame of raw `**` and `[](…)`, which is what this used to paint on every
 * first render, cache or no cache (roadmap `markdown-raw-flash`).
 *
 * A fetch that fails says so, above that same text. It is the one place in the
 * app that can say it: a title's fallback is a title either way, but a
 * document whose renderer never came would otherwise be a page of source with
 * no explanation.
 */
import { noteAsked, tableOf, type ClaimKey, type Claims, type Names, wikilinkPath } from "@olai/format"
import { createComponent, createEffect, createMemo, createRoot, createSignal, getOwner, onCleanup, runWithOwner, Show } from "solid-js"
import { insert, type JSX } from "@solidjs/web"

import { markdownFailure, markdownReady, markdownWaiting } from "./chunk.ts"
import { renderMarkdown, renderStreaming, renderLineLanding } from "./render.ts"
import { markdownExcerpt } from "./excerpt.ts"
import { escapeHtml } from "./tags.ts"
import { busyMark, waitingMark } from "./waiting.ts"
import { applyLink } from "./rewrite/links.ts"
import { BLOCK_ATTRIBUTE } from "./rewrite/blocks.ts"
import { EMBED_ATTRIBUTE } from "./rewrite/embeds.ts"
import { boxFor, PICTURE_FILE, PICTURE_LAST, pictureFrom, plainAddress, WRITTEN_SRC } from "./rewrite/pictures.ts"
import { blockRoot } from "./root.ts"
import { applyWikilink } from "./wikilinks.ts"
import { ASKED_NOTHING, madeAsking, type AskTable } from "./table.ts"

/** A block's drawing and the answers it read off the table to make it. */
interface Drawn {
  readonly html: string
  readonly asked: ReadonlySet<ClaimKey>
}
/** The same drawing: the same HTML, made from the same answers. */
const sameDrawn = (was: Drawn | undefined, now: Drawn | undefined): boolean =>
  was === now || (was !== undefined && now !== undefined && was.html === now.html
    && was.asked.size === now.asked.size && [...was.asked].every((key) => now.asked.has(key)))

/**
 * A DRAWING FOR A FENCE — what a caller hands {@link Markdown} for a language,
 * mounted into each fence in that language. It is handed the fence's text as
 * written and the file the text is in.
 */
export type FenceFace = (props: { readonly text: string; readonly file: string }) => JSX.Element

/**
 * A DRAWING OF A NOTE AN EMBED FINDS — what a caller hands {@link Markdown}
 * for `![[Dog]]` alone on its line, once the name finds `file`: the `#` parts
 * the embed was written with, and the address and words of the link it would
 * otherwise be.
 */
export type EmbedFace = (props: {
  readonly file: string
  readonly fragments: ReadonlyArray<string>
  readonly href: string | undefined
  readonly words: string
}) => JSX.Element

/** The attribute an embed's mounted drawing carries — what tells a block the
 *  elements under it are another block's, drawn from another file. */
const EMBEDDED = "data-olai-embedded"

/** The elements matching `selector` that belong to this block: not the ones
 *  of a note an embed drew inside it, which that note's own block keeps. */
const own = <E extends Element>(container: HTMLElement | undefined, selector: string): ReadonlyArray<E> =>
  [...(container?.querySelectorAll<E>(selector) ?? [])].filter((element) => {
    const drawn = element.parentElement?.closest(`[${EMBEDDED}]`)
    return drawn === null || drawn === undefined || !container?.contains(drawn)
  })

/** This block's own marked pictures: not a fence face's, which are the face's
 *  whatever they carry — the rule `./rewrite/pictures.ts`'s `unfetched` keeps
 *  too. */
const ownPictures = (container: HTMLElement | undefined): ReadonlyArray<HTMLElement> =>
  own<HTMLElement>(container, `[${PICTURE_FILE}]`).filter((picture) => {
    const face = picture.closest(`[${BLOCK_ATTRIBUTE}]`)
    return face === null || !container?.contains(face)
  })

/** One picture as measured: the element, and the file it draws. */
type Pictured = readonly [HTMLElement, string]
/** The same pictures: the same elements, each drawing the same file. */
const samePictured = (before: ReadonlyArray<Pictured>, after: ReadonlyArray<Pictured>): boolean =>
  before.length === after.length && before.every(([element, file], at) => after[at]?.[0] === element && after[at]?.[1] === file)

export function Markdown(props: {
  /** The served directory's door onto the file-kinds table (`./table.ts`),
   *  or absent with no directory: the text is then drawn with no table. */
  readonly table?: AskTable
  readonly source: string
  /** The directory's name index, which holds its membership too: identity
   *  changes only when a path arrives or leaves. */
  readonly names?: Names
  readonly from: string
  /** The door to one served file's revision, read where it is asked — so a
   *  reading of it wakes on that file's moves and on no other's — or
   *  `undefined` where no directory is served. A picture is fetched from its
   *  file's address at that revision, which is what makes a changed file
   *  redrawn. Required, as `from` is, so no page can forget it. */
  readonly revision: ((file: string) => number | undefined) | undefined
  readonly class?: string
  readonly testid?: string
  /** This text is still arriving, so it is rendered but not CACHED: every
   *  prefix of a growing answer is a string that will never be asked for
   *  again. See ./render.ts. */
  readonly live?: boolean
  /** A clipped document/section face, using the same decoration and states:
   *  from the heading or block whose id is `at` (./excerpt.ts). */
  readonly excerpt?: { readonly at?: string; readonly blocks: number }
  readonly landing?: { readonly line: number; readonly needles: ReadonlyArray<string> }
  /**
   * A drawing per fence language. A fence in one of these languages is drawn
   * by its face rather than as code: the render makes it a placeholder holding
   * the fence's text (`./rewrite/blocks.ts`), and each face is mounted into its
   * placeholder and disposed whenever the HTML is replaced, the map changes, or
   * this component goes. A page that hands no map draws every fence as code.
   */
  readonly fences?: ReadonlyMap<string, FenceFace>
  /** Draw the text's `#tags` and `@mentions` as tags, as a title's are — a
   *  document's body and a row's note, where the index files them. A press
   *  on one is the page's around: a document's searches for it, an outline's
   *  filters by it. */
  readonly tags?: boolean
  /**
   * A drawing for the note an embed alone on its line finds, or `undefined`
   * to leave that one a link — so a caller decides, per file, how deep and
   * how circular it lets embeds go. The render makes each such embed a
   * placeholder holding its link (`./rewrite/embeds.ts`), and each drawing is
   * mounted into it and disposed as a fence's is. Without it every embed of a
   * note is a link.
   */
  readonly embeds?: (file: string) => EmbedFace | undefined
}) {
  let container: HTMLDivElement | undefined
  /** The languages the page has a drawing for, which the render makes into
   *  placeholders. The caller keeps its map while the same faces are hung, so
   *  this is read again only when they change, and a rendering with the same
   *  languages is the one the render's cache already holds. */
  const fenceLanguages = (): ReadonlySet<string> | undefined =>
    props.fences === undefined || props.fences.size === 0 ? undefined : new Set(props.fences.keys())
  const asked = () => ({ fences: fenceLanguages(), tags: props.tags === true, embeds: props.embeds !== undefined })
  /** The drawing, made with the table it is handed. */
  const draw = (claims: Claims | undefined): string =>
    props.live === true
      ? renderStreaming(claims, props.source, props.from)
      : props.landing !== undefined
        ? renderLineLanding(claims, props.source, props.from, props.landing.line, props.landing.needles, undefined, asked())
        : renderMarkdown(claims, props.source, props.from, undefined, asked())
  // `markdownReady()` both answers and asks — reading it here is what starts
  // the fetch, and what re-runs this memo when the file lands.
  //
  // DRAWN THROUGH THE DOOR, so this memo is woken by the answers the drawing
  // read off the table and by nothing else in it — and it keeps those keys,
  // which the decoration below reads too (juspay/olai#766).
  const rendered = createMemo((): Drawn | undefined => {
    if (!markdownReady()) return undefined
    const table = props.table
    if (table === undefined) return { html: draw(undefined), asked: ASKED_NOTHING }
    return table((claims) => {
      const made = madeAsking(claims, draw)
      return { html: made.value, asked: made.asked }
    })
  }, { equals: sameDrawn })
  const html = createMemo(() => {
    const value = rendered()?.html
    return value !== undefined && props.excerpt ? markdownExcerpt(value, props.excerpt) : value
  })
  /** The plain table for a callback below, read through the door with the
   *  keys the drawing asked — so the callback is run again when one of those
   *  answers moves, and reads a plain value when it is. */
  const plainTable = (): Claims | undefined => {
    const keys = rendered()?.asked ?? ASKED_NOTHING
    return props.table?.((claims) => {
      noteAsked(claims, keys)
      return tableOf(claims)
    })
  }
  /** THIS BLOCK'S PICTURES and the file each draws, in the order it draws
   *  them — MEASURED, because the pictures are in HTML this component hands to
   *  `innerHTML` and re-aims in place, so they exist only after the effect
   *  phase that wrote them. The links effect below reads the page and sets
   *  this; the pictures effect after it reads one revision per file. By
   *  ELEMENT as well as by file, so new HTML drawing the same files is still a
   *  new measure: those pictures have no address yet. */
  const [pictured, setPictured] = createSignal<ReadonlyArray<Pictured>>([], { equals: samePictured })
  // The directory's name index changes link decoration, never the rendered
  // selection/details state. Both loops write what the rewrite pass wrote into
  // the tree, from the same answer it drew it from (./rewrite/links.ts,
  // ./wikilinks.ts) — the marks it left behind are what each link is found and
  // redrawn by.
  createEffect(
    () => {
      // The rendering is read for the DEPENDENCY: new HTML is new elements to
      // bring in step, and so is a move in the index they are decorated from.
      html()
      return { names: props.names, claims: plainTable(), from: props.from }
    },
    ({ names, claims, from }) => {
      // A STANDARD LINK is a path, and a name only when that path names no
      // file: the index decides its dead mark and, then, which file its name
      // finds — asked of the href as written, which is the mark each link
      // carries.
      for (const link of own<HTMLAnchorElement>(container, "a[data-link-written]")) {
        applyLink(link, claims, names, from)
      }
      // A WIKILINK FINDS ITS FILE BY NAME, so a file arriving or leaving can
      // heal one, kill one or re-aim one at a nearer namesake. Each is brought
      // in step here, in place — the prose is not rendered again, so a reader's
      // selection and the folds around it stay where they were.
      for (const link of own<HTMLElement>(container, "[data-wikilink]")) {
        applyWikilink(link, claims, names, from)
      }
      // …AND WHICH FILES ITS PICTURES DRAW NOW, measured once the links are
      // in step: an embed re-aimed at a nearer namesake draws another file.
      setPictured(ownPictures(container).map((picture) => [picture, picture.getAttribute(PICTURE_FILE) ?? ""] as const))
    },
  )
  // EACH PICTURE AT ITS FILE'S REVISION. The HTML marks the file a picture
  // draws and carries no address (./rewrite/pictures.ts); the address is
  // written here, so a file that moves is fetched again without the prose
  // being drawn again, and the block is woken by the revisions of ITS files
  // only — one answer per measured file — never by every head in the vault.
  //
  // What else wakes it comes through the measure: new HTML (a streaming
  // answer replaces its HTML per chunk), and a move in the index, the claims
  // or `from` that re-aimed an embed, are all things the links effect reads
  // and measures after. Reading them here too would run this once with the
  // old measure and again with the new one.
  createEffect(
    () => {
      const revision = props.revision
      return new Map(pictured().map(([, file]) => [file, revision?.(file)] as const))
    },
    (revisions) => {
      for (const drawn of ownPictures(container)) {
        const file = drawn.getAttribute(PICTURE_FILE)
        // A file not measured yet is the next run's: the measure is what
        // wakes it.
        if (file === null || !revisions.has(file)) continue
        const revision = revisions.get(file)
        const picture = drawn instanceof HTMLImageElement ? drawn : undefined
        // AN EMBED'S picture-or-box is the name index's (./wikilinks.ts's
        // `applyWikilink`), which draws the box when its file leaves; only its
        // address is written here.
        if (drawn.hasAttribute("data-wikilink")) {
          const href = mediaHref(file, revision)
          if (picture !== undefined && (revision !== undefined || !picture.hasAttribute("src"))
            && picture.getAttribute("src") !== href) picture.setAttribute("src", href)
          continue
        }
        // A PLAIN PICTURE appears and disappears with its file
        // (./rewrite/pictures.ts's `plainAddress`), and is redrawn only when
        // the address it should have is not the one it last had.
        const last = picture === undefined ? drawn.getAttribute(PICTURE_LAST) : picture.getAttribute("src")
        const want = plainAddress(file, revision, last)
        if (want === last) continue
        if (want === undefined) {
          if (picture !== undefined) picture.replaceWith(boxFor(picture, picture.getAttribute(WRITTEN_SRC) ?? ""))
        } else if (picture === undefined) {
          drawn.replaceWith(pictureFrom(drawn, want))
        } else {
          picture.setAttribute("src", want)
        }
      }
    },
  )
  // EACH CLAIMED FENCE'S DRAWING, mounted into its placeholder under this
  // component's owner, so it reads the page's context and goes with it. All
  // of them are disposed before the next set is mounted: a placeholder the new
  // HTML replaced is gone, and one that survived is mounted afresh from the
  // text it still holds — the fallback code block is hidden, never removed.
  const owner = getOwner()
  let mounted: Array<() => void> = []
  const unmount = (): void => {
    for (const dispose of mounted) dispose()
    mounted = []
  }
  createEffect(
    () => {
      html()
      return { faces: props.fences, file: props.from }
    },
    ({ faces, file }) => {
      if (faces !== undefined) {
        for (const placeholder of own<HTMLElement>(container, `[${BLOCK_ATTRIBUTE}]`)) {
          const Face = faces.get(placeholder.getAttribute(BLOCK_ATTRIBUTE) ?? "")
          if (Face === undefined) continue
          const code = placeholder.firstElementChild
          const text = code?.textContent ?? ""
          mounted.push(runWithOwner(owner, () => createRoot((dispose) => {
            // The face's own host, and the code block hidden under it, both put
            // back by this root's disposal.
            const host = document.createElement("div")
            code?.setAttribute("hidden", "")
            placeholder.append(host)
            onCleanup(() => {
              host.remove()
              code?.removeAttribute("hidden")
            })
            insert(host, () => createComponent(Face, { text, file }))
            return dispose
          })))
        }
      }
      // The set standing now is torn down before the next one is mounted, and
      // when this component goes — which is what "all of them are disposed
      // before the next set is mounted" means.
      return unmount
    },
  )
  // EACH NOTE EMBED'S DRAWING, mounted the same way, after the links above
  // are in step: the note is the one the embed's own link finds now, and one
  // the caller declines stays the link. The link is hidden under the
  // drawing, never removed.
  //
  // A BOX WHOSE NOTE DID NOT CHANGE IS LEFT ALONE. The name index moves when
  // any file arrives or leaves, and the effects above answer that in place
  // so the prose is not drawn again; a box is the same — kept, with the
  // callout a reader unfolded in it still unfolded, unless its place is gone
  // with new HTML or its name now finds another note.
  const embedded = new Map<HTMLElement, { readonly file: string; readonly dispose: () => void }>()
  const unembed = (placeholder: HTMLElement): void => {
    embedded.get(placeholder)?.dispose()
    embedded.delete(placeholder)
  }
  onCleanup(() => {
    for (const placeholder of [...embedded.keys()]) unembed(placeholder)
  })
  createEffect(
    () => {
      html()
      return { faceFor: props.embeds, names: props.names, claims: plainTable(), from: props.from }
    },
    ({ faceFor, names, claims, from }) => {
      const placed = new Set<HTMLElement>()
      const candidates = faceFor === undefined || names === undefined || claims === undefined
        ? []
        : own<HTMLElement>(container, `[${EMBED_ATTRIBUTE}]`).map((placeholder) => ({ placeholder, faceFor, names, claims }))
      for (const { placeholder, faceFor, names, claims } of candidates) {
        const link = placeholder.querySelector<HTMLElement>("[data-wikilink]")
        const target = link?.dataset["wikilink"]
        if (link === null || target === undefined) continue
        const file = wikilinkPath(names, claims, from, target)
        const Face = file === null ? undefined : faceFor(file)
        if (file === null || Face === undefined) continue
        placed.add(placeholder)
        if (embedded.get(placeholder)?.file === file) continue
        unembed(placeholder)
        const parts = link.dataset["wikilinkFragments"]
        const fragments = parts === undefined ? [] : JSON.parse(parts) as ReadonlyArray<string>
        const href = link.getAttribute("href") ?? undefined
        const words = (link.textContent ?? "").trim()
        embedded.set(placeholder, {
          file,
          dispose: runWithOwner(owner, () => createRoot((dispose) => {
            const host = document.createElement("div")
            host.setAttribute(EMBEDDED, "")
            link.setAttribute("hidden", "")
            placeholder.append(host)
            onCleanup(() => {
              host.remove()
              link.removeAttribute("hidden")
            })
            insert(host, () => createComponent(Face, { file, fragments, href, words }))
            return dispose
          })),
        })
      }
      // A place the new HTML replaced, or one whose name finds no note now.
      for (const placeholder of [...embedded.keys()]) if (!placed.has(placeholder)) unembed(placeholder)
    },
  )
  /** Is this block still WAITING on the renderer — the arrival's own answer
   *  (./chunk.ts), not `html() === undefined`, which is "not rendered" and is
   *  true of a page whose renderer failed as well. The two agree inside this
   *  branch, since the `<Show>` above sends a failure the other way; reading
   *  the one answer is what stops that agreement being a thing somebody has to
   *  keep true. ./title.ts reads the same signal for the same reason. */
  const waiting = markdownWaiting
  const classes = (): string => `olai-md ${props.class ?? ""}`

  return (
    <Show
      when={markdownFailure()}
      fallback={
        <div ref={element => { container = element; blockRoot(element) }}
          // The SAME element either way — nothing remounts when the rendering
          // replaces the source, so nothing on the page moves but the words
          // themselves. What it LOOKS like while it waits, down to its
          // `pre-wrap`, is the sheet's (../styles.css).
          class={classes()}
          data-testid={props.testid}
          // The waiting face, which every surface holding unrendered source
          // wears (./waiting.ts, ../styles.css) — this element rather than a
          // wrapper, because what the rule blurs is what is inside it.
          data-markdown={waitingMark(waiting())}
          aria-busy={busyMark(waiting())}
          // Safe because the pipeline sanitises (see ./render.ts), and because
          // the text of the file it came from is escaped when there is no
          // pipeline yet.
          onClick={event => {
            if (intentOf(event) === null || !(event.target instanceof Element)) return
            // The sanitiser keeps neither `download` nor `target` on a `#` link.
            const href = event.target.closest("a[href]")?.getAttribute("href")
            if (!href?.startsWith("#")) return
            event.preventDefault()
            try { container?.querySelector(`#${CSS.escape(decodeURIComponent(href.slice(1)))}`)?.scrollIntoView({ block: "nearest" }) } catch { /* malformed local fragment */ }
          }}
          innerHTML={html() ?? escapeHtml(props.source)}
        />
      }
    >
      {(failed) => (
        <div class={classes()} data-testid={props.testid} data-markdown="failed">
          <p class="text-alarm">
            Couldn't format this file, so it's shown as plain text. Reload to
            try again. ({failed().message})
          </p>
          <div class="whitespace-pre-wrap">{props.source}</div>
        </div>
      )}
    </Show>
  )
}

/**
 * A CALLOUT AS THE PAGE DRAWS IT — `@olai/prose`'s `callout.ts` reads one,
 * the pipeline's handler (`./pipeline.ts`) makes its box, and this writes the
 * box's look once the sanitiser has run, as a wikilink is drawn.
 *
 * The handler's box is a `<details>` titled by its `<summary>` for a callout
 * that folds — both on the sanitiser's own list, so the keyboard and a screen
 * reader fold it with nothing written here — and a `<div>` for one that does
 * not. What type it is and whether it starts open ride the element's `data`,
 * which no attribute an author writes can spell; {@link drawCallout} writes
 * them out as the classes `./all.css` styles and the `open` a `+` asks for.
 * Only the parser's node makes the `data`, so a `<div>` written into a note
 * never becomes a callout.
 */
import type { Element } from "hast"

/** What the handler hands the walk after the sanitiser. */
export interface CalloutDrawn {
  /** The type's family (`@olai/prose`'s `calloutFamily`), which sets its look. */
  readonly family: string
  /** Whether a foldable callout starts open. */
  readonly open: boolean
}

declare module "hast" {
  interface ElementData {
    /** A callout's box, from the pipeline's handler to {@link drawCallout}. */
    callout?: CalloutDrawn
  }
}

/** The callout an element is, if the handler made it one. */
export const calloutOf = (element: Element): CalloutDrawn | undefined => element.data?.callout

/** Its classes, its family and its fold, written now the sanitiser has run:
 *  the box, then its title line and its body by place. */
export const drawCallout = (element: Element, drawn: CalloutDrawn): void => {
  element.properties = { ...element.properties, className: ["olai-callout"], dataCallout: drawn.family, ...(drawn.open ? { open: true } : {}) }
  const [title, body] = element.children.filter((child): child is Element => child.type === "element")
  if (title !== undefined) title.properties = { ...title.properties, className: ["olai-callout-title"] }
  if (body !== undefined) body.properties = { ...body.properties, className: ["olai-callout-body"] }
}

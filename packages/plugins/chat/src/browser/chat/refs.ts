import { atNode, type Route } from "olai-plugin-navigation/routes"

/** Ignore fences and resolve placement ids through the declared outline reader. */
export const nodeNamedBy = (

  text: string | null,
  inFence: boolean,
  resolve: (id: string) => string | null,
): Span => {
  const asked = askedOf(text, inFence)
  return { asked, id: asked === null ? null : resolve(asked) }
}

interface Span {
    readonly asked: string | null
    readonly id: string | null
}

const askedOf = (text: string | null, inFence: boolean): string | null => {
  if (inFence) return null
  const id = (text ?? "").trim()
  return id === "" ? null : id
}

const inFenceAt = (span: Element): boolean => span.parentElement?.tagName === "PRE"

/**
 * WHICH IDS A RENDERED MESSAGE NAMES — the question half of {@link markNodeRefs},
 * asked on its own.
 *
 * A message DECLARES these as a reading (`../references.ts`'s `createDeclared`
 * takes an `asks`) rather than writing them in from the marking pass, so the
 * set's answers and the marks drawn from them are one derivation rather than a
 * signal an effect keeps a flush behind the words.
 *
 * Off the same two rules the pass marks by, which is what keeps the two from
 * disagreeing about which spans were asked about: a fence says nothing, and an
 * empty span names nothing.
 */
export const askedIn = (root: HTMLElement): ReadonlyArray<string> => {
  const asked = new Set<string>()
  for (const span of root.querySelectorAll("code")) {
    const says = askedOf(span.textContent, inFenceAt(span))
    if (says !== null) asked.add(says)
  }
  return [...asked]
}

/** Reconcile reference anchors after each streamed render and return the ids
 * to batch-request. Keep this outside the pure, source-cached Markdown pipeline. */
export const markNodeRefs = (
  root: HTMLElement,
  resolve: (id: string) => string | null,
  href: (route: Route) => string,
): ReadonlyArray<string> => {
  const asked = new Set<string>()
  for (const span of root.querySelectorAll("code")) {
    // ONE reading of the span, answering both halves ({@link Span}): what the
    // set is asked about, and the resolved id the span is marked with — the
    // span goes on saying what the agent wrote, and points at the node a reader
    // can be shown.
    const { asked: says, id } = nodeNamedBy(span.textContent, inFenceAt(span), resolve)
    if (says !== null) asked.add(says)
    const anchor = span.parentElement?.matches("a[data-node-chip]") ? span.parentElement as HTMLAnchorElement : undefined
    if (id === null) { if (anchor) anchor.replaceWith(span); continue }
    // Authored links already supply a destination; never nest anchors.
    if (!anchor && span.closest("a")) continue
    const link = anchor ?? document.createElement("a")
    link.dataset.nodeChip = ""
    link.title = "Show this row"
    link.setAttribute("href", href(atNode(id)))
    if (!anchor) { span.replaceWith(link); link.append(span) }

  }
  return [...asked]
}


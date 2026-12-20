/**
 * A VERB ON THE AGENT LINE — `Open beside ›`, `Fresh start`, `Close` — is a
 * word in the line's own type, washed on hover, and exactly as tall as the
 * words beside it. Not a pill: the line wraps in a narrow pane, and a pill's
 * border and padding made the row it landed on six pixels taller than the row
 * it left, so the page's pinned head grew and shrank by that much every time
 * `Working…` came and went — a head that wobbles over a conversation while an
 * agent works, and a scroll the transcript had to learn to forgive
 * (`../chat/Transcript.tsx`'s anchoring).
 *
 * BELOW `md` IT IS A FINGER'S BOX (`TARGET_BOX`), always rather than while
 * something is going on, so the line is one height there and does not wobble
 * either: a phone has no pointer to aim at a word with. It carries no display
 * of its own, so a site that hides it below `md` says so alone; a box takes
 * the size where it is a button, and a link spells `inline-flex` itself.
 */
import { TARGET_BOX } from "@olai/ui-primitives/touch.ts"

export const LINE_VERB = `rounded-control px-1.5 text-label text-muted hover:bg-ink/5 hover:text-ink ${TARGET_BOX} md:min-h-0 md:min-w-0`

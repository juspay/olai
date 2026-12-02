/**
 * OPENCODE'S MARK — a terminal's own two shapes, the prompt chevron and the
 * caret rule, which is what the agent is and what tells it apart from a burst at
 * a glance.
 *
 * ## Why it is in this package
 *
 * It was a `MARKS` record inside `@olai/web`, keyed by engine id, with the three
 * engines' shapes next to each other in one core file. That table cannot exist
 * any more and should not: `packages/bundle/src/fence.test.ts` holds as an
 * equality per package that no general package spells a plugin's name in code,
 * and an ENGINE is a plugin now. The rule is the right one rather than an
 * obstacle — what a tenant looks like is a decision made where somebody knows
 * what the tenant IS — and it is the same move kolu's and odu's marks already
 * made.
 *
 * ## What core keeps, and what it may not
 *
 * The ELEMENT is core's — the sixteen-unit box, the size, `aria-hidden`, the
 * `data-mark` attribute — because those are facts about the COLUMN a mark is
 * read in rather than about the engine (`@olai/web`'s `chat/AgentMark.tsx`).
 * What arrives from here is a `<g>` and nothing else. And it must never borrow
 * another engine's shape: a reader who learns "the burst means Claude" would be
 * told something false the first time it turned up on somebody else's row.
 *
 * BUNDLED AND OURS: a few SVG shapes in this file, no network and no traced
 * logo. `currentColor` throughout, so it takes the colour of the line it sits on
 * and is legible in both themes without a palette of its own.
 */

import type { JSX } from "@solidjs/web"

export const OpencodeMark = (): JSX.Element => (
  <g
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    fill="none"
  >
    <polyline points="3,4 7,8 3,12" />
    <line x1="8.5" y1="12" x2="13" y2="12" />
  </g>
)

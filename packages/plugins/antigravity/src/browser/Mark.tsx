/**
 * ANTIGRAVITY CLI'S MARK — kolu's own "A", drawn in chat's box.
 *
 * THE DRAWING IS KOLU'S, imported rather than retyped: `antigravityVocab.mark`
 * (`kolu-antigravity/schemas`) is the letterform kolu draws on a terminal row
 * running `agy`, chosen there because Google's press page publishes its icon
 * files without terms for use inside another product. So a terminal row and a
 * chat with this agent wear the same letter, and the icon question is answered
 * once, in kolu.
 *
 * WHAT IS OLAI'S is the `<g>` alone: kolu's box is `mark.viewBox` wide and
 * chat's is sixteen units (`olai-plugin-chat`'s `chat/AgentMark.tsx`), so the
 * group scales one into the other. The element, its size, `aria-hidden` and
 * `data-mark` are core's. `currentColor`, so it takes the colour of the line it
 * sits on in both themes.
 */

import { antigravityVocab } from "kolu-antigravity/schemas"
import { For } from "solid-js"
import type { JSX } from "@solidjs/web"

const { mark } = antigravityVocab

/** The box a mark is drawn in, in units (core's element). */
const TARGET_BOX = 16

/** The box the mark was drawn in, read off its own `viewBox` (`minX minY width height`). */
const sourceBox = Number(mark.viewBox.split(/\s+/)[2])

/** Whether kolu draws the mark with strokes rather than fills. */
const stroked = mark.paint === "stroke"

export const AntigravityMark = (): JSX.Element => (
  <g
    transform={`scale(${TARGET_BOX / sourceBox})`}
    fill={stroked ? "none" : "currentColor"}
    stroke={stroked ? "currentColor" : "none"}
    // kolu's own width, in kolu's units: the group's scale carries it into
    // this box with the paths, so a stroked mark keeps its weight.
    stroke-width={stroked ? mark.strokeWidth : undefined}
  >
    <For each={mark.paths}>{(d) => <path d={d} />}</For>
  </g>
)

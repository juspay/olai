/**
 * ONE LINE — its mark, its words, its quieter words, and where it opens.
 *
 * Every word on it is the line's own, as its source handed it in. An olai
 * address opens inside olai like any link (navigation answers the click on an
 * ordinary anchor); an `https://` address opens a new browser tab; anything
 * else is text with no link (`../lines.ts`'s `openingOf`). A line has no
 * buttons.
 */
import type { Item } from "@olai/widgets"
import { Dynamic } from "@solidjs/web"
import { Show } from "solid-js"

import { openingOf } from "../lines.ts"
import { TESTID } from "../testids.ts"

/** The five fields a line is drawn from, which a wire line and a kit item
 *  both have. */
type LineValue = Pick<Item, "id" | "label" | "detail" | "tone" | "href">

const SHAPE =
  "flex min-w-0 min-h-11 items-center gap-2 rounded-control px-2 py-1 text-body leading-snug text-ink no-underline md:min-h-7 md:py-0.5"

/** The sidebar's dot for `alarm`, the same dot in the `doing` colour for
 *  `notice`, the sidebar's ring for `quiet`, and nothing for no tone. */
const MARK: Readonly<Record<string, string>> = {
  alarm: "rounded-full bg-alarm",
  notice: "rounded-full bg-doing",
  quiet: "rounded-full border border-muted bg-transparent",
}

export function Line(props: { readonly line: LineValue; readonly source?: string }) {
  const opening = () => openingOf(props.line.href)
  return (
    <Dynamic
      component={opening() === null ? "div" : "a"}
      href={opening()?.href}
      target={opening()?.kind === "outside" ? "_blank" : undefined}
      rel={opening()?.kind === "outside" ? "noopener noreferrer" : undefined}
      class={`${SHAPE} ${opening() === null ? "" : "hover:bg-ink/5"}`}
      data-testid={TESTID.nowLine}
      data-line-id={props.line.id}
      data-mark={props.line.tone}
    >
      <span class={`size-1.5 shrink-0 ${props.line.tone === undefined ? "" : MARK[props.line.tone]}`} aria-hidden="true" />
      <span class="shrink-0 truncate">{props.line.label}</span>
      <span class={`min-w-0 flex-1 truncate text-label ${props.line.tone === "alarm" ? "text-alarm" : "text-muted"}`} data-testid={TESTID.nowLineDetail}>
        {props.line.detail ?? ""}
      </span>
      <Show when={props.source}>
        {(source) => <span class="shrink-0 text-caption text-muted">{source()}</span>}
      </Show>
    </Dynamic>
  )
}

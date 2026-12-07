/**
 * THE NOW PAGE — the heading, the agent's line, and what is waiting.
 *
 * Until an agent sorts it, the page is a heading per source with its plain
 * list: at most five lines, then a last line linking the source's whole list.
 * With nothing waiting it says so.
 */
import { For, Show } from "solid-js"
import { Dynamic } from "@solidjs/web"
import { Empty } from "@olai/web/client/Empty.tsx"

import { plainOf } from "../lines.ts"
import { TESTID } from "../testids.ts"
import type { Source, Waiting } from "../wire.ts"
import { Line } from "./Line.tsx"

export const HEADING = "m-0 px-2 font-sans text-caption font-semibold uppercase tracking-[0.08em] text-muted mb-1"

function PlainList(props: { readonly source: Source }) {
  const plain = () => plainOf(props.source)
  return (
    <section class="mt-4 mb-6" data-testid={TESTID.nowSource} data-plugin={props.source.plugin}>
      <h2 class={HEADING}>{props.source.said}</h2>
      <ul class="m-0 list-none p-0">
        <For each={plain().shown} keyed={(line) => line.id}>{(line) => <li><Line line={line()} /></li>}</For>
      </ul>
      <Show when={plain().last}>
        {(last) => (
          <Dynamic
            component={props.source.href === undefined ? "p" : "a"}
            href={props.source.href}
            class="m-0 block px-2 py-1 text-caption text-muted no-underline hover:text-ink"
            data-testid={TESTID.nowRest}
          >{last()}</Dynamic>
        )}
      </Show>
    </section>
  )
}

export function NowPage(props: {
  readonly waiting: () => Waiting
  readonly today: () => string
}) {
  const sources = () => props.waiting().sources.filter((source) => source.items.length > 0)
  return (
    <section data-testid={TESTID.nowPage}>
      <header class="mb-4 flex items-baseline gap-3">
        <h1 class="m-0 font-sans text-display font-semibold tracking-tight italic">Now</h1>
        <span class="text-body text-muted tabular-nums" data-testid={TESTID.nowDay}>{props.today()}</span>
      </header>
      <Show when={props.waiting().read && sources().length === 0}>
        <Empty line="Nothing needs you right now." />
      </Show>
      <div class="-mx-2" style={{ "max-width": "46rem" }}>
        <For each={sources()} keyed={(source) => source.plugin}>{(source) => <PlainList source={source()} />}</For>
      </div>
    </section>
  )
}

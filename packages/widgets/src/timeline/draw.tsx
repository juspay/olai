import { For, Show } from "solid-js"

import type { Item } from "../kit.ts"
import { defineDrawing } from "../solid/drawn.ts"
import { dayOfTime, type TimelineView, timeline, type When } from "./model.ts"

const pad = (n: number): string => String(n).padStart(2, "0")
const DAY = 86_400_000

/** The time beside an item on the spine: the clock for an instant today, else
 *  how far its day is from today. */
const timeOf = (item: Item, when: When, today: string): string => {
  const at = item.at ?? ""
  if (when === "Today") {
    const date = new Date(at)
    return at.includes("T") && !Number.isNaN(date.getTime()) ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : "today"
  }
  const days = Math.round((Date.parse(dayOfTime(at)) - Date.parse(today)) / DAY)
  if (Number.isNaN(days)) return at
  if (days === -1) return "yesterday"
  if (days === 1) return "tomorrow"
  return days < 0 ? `${-days} days ago` : `in ${days} days`
}

export const drawnTimeline = defineDrawing<TimelineView>(timeline.kind, (props) =>
  <div class="wk-box">
    <Show when={props.view.title}>{(title) => <h2 class="wk-title">{title()}</h2>}</Show>
    <div class="wk-spine">
      <For each={props.view.groups} keyed={(group) => group.when}>{(group) => <>
        <div class="wk-when-group">{group().when}</div>
        <For each={group().items} keyed={(item) => item.id}>{(item) => <>
          <div class="wk-time">{timeOf(item(), group().when, props.view.today)}</div>
          <div class="wk-dot" data-tone={item().tone}><span /></div>
          <div class="wk-item" data-line-id={item().id} data-source={item().source} data-tone={item().tone}>
            {props.Link({
              href: item().href,
              class: "wk-line",
              get children() {
                return <>
                  <span class="wk-label">{item().label}</span>
                  <span class="wk-detail" data-tone={item().tone}>{item().detail ?? ""}</span>
                  <span class="wk-source">{item().source}</span>
                </>
              },
            })}
          </div>
        </>}</For>
      </>}</For>
    </div>
  </div>)

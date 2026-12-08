import { For, Show } from "solid-js"

import { defineDrawing } from "../solid/drawn.ts"
import { dayOf, timeOf } from "../timeline/spine.ts"
import { alongOf, day, DAY_TAG, type DayPin, type DayView } from "./model.ts"

/** A share of the strip as a CSS length: `14.29%`. */
const share = (along: number): string => `${Math.round(along * 10000) / 100}%`

/** Now's words stand to the left of its line, unless the strip has less room there than this share. */
const NOW_ROOM = 0.08

/** THE DAY, DRAWN. Nothing is decided here: where a pin stands and how high
 *  are the model's. The pins are written in time order with now between
 *  them, because narrow, the same elements are a list (./day.css). */
export const drawnDay = defineDrawing<DayView>(day.kind, (props) => {
  /** Where now stands: only while the host says the instant, it is the day drawn, and it falls within the strip's hours. */
  const now = () => {
    const at = props.now
    const clock = at === undefined || dayOf(at) !== props.view.today ? undefined : timeOf(at)
    const along = clock === undefined ? undefined : alongOf(clock, props.view)
    return clock === undefined || along === undefined ? undefined : { clock, along }
  }
  const hours = () => Array.from({ length: Math.floor((props.view.to - props.view.from) / 2) + 1 }, (_, index) => props.view.from + index * 2)
  const gone = () => props.view.pins.filter((pin) => now() !== undefined && pin.time <= now()!.clock)
  const coming = () => props.view.pins.filter((pin) => now() === undefined || pin.time > now()!.clock)
  const Pin = (pin: { readonly pin: DayPin }) => (
    <div class="wk-pin" data-line-id={pin.pin.item.id} data-source={pin.pin.item.source} data-tone={pin.pin.item.tone}
      data-flip={pin.pin.flip ? "" : undefined} style={{ "--wk-at": share(pin.pin.at), "--wk-lane": String(pin.pin.lane) }}>
      {props.Link({
        get href() { return pin.pin.item.href },
        class: "wk-pin-tag",
        get children() {
          return <>
            <b class="wk-pin-time">{pin.pin.time}</b>
            <span class="wk-label">{pin.pin.item.label}</span>
            <span class="wk-source">{pin.pin.item.source}</span>
          </>
        },
      })}
      <span class="wk-pin-stem" aria-hidden="true" />
      <span class="wk-pin-dot" aria-hidden="true" />
    </div>
  )
  return (
    <div class="wk-box wk-day">
      <div class="wk-day-head">
        <h2 class="wk-title">Today</h2>
        <For each={props.view.chips} keyed={(chip) => chip.item.id}>{(chip) =>
          <span class="wk-chip" data-line-id={chip().item.id} data-source={chip().item.source} data-tone={chip().item.tone}>
            {props.Link({
              get href() { return chip().item.href },
              class: "wk-chip-link",
              get children() {
                return <>
                  <span class="wk-label">{chip().item.label}</span>
                  <Show when={chip().late}>{(late) => <span class="wk-chip-late">{late()}</span>}</Show>
                </>
              },
            })}
          </span>}
        </For>
      </div>
      <div class="wk-day-track" style={{ "--wk-lanes": String(props.view.lanes), "--wk-tag": share(DAY_TAG) }}>
        <Show when={now()}>{(at) => <span class="wk-day-gone" aria-hidden="true" style={{ width: share(at().along) }} />}</Show>
        <span class="wk-day-rail" aria-hidden="true" />
        <For each={hours()}>{(hour) =>
          <span class="wk-day-hour" aria-hidden="true" style={{ left: share((hour - props.view.from) / (props.view.to - props.view.from)) }}>{String(hour).padStart(2, "0")}</span>}
        </For>
        <For each={gone()} keyed={(pin) => pin.item.id}>{(pin) => <Pin pin={pin()} />}</For>
        <Show when={now()}>{(at) =>
          <div class="wk-day-now" data-flip={at().along < NOW_ROOM ? "" : undefined} style={{ "--wk-at": share(at().along) }}><span>now {at().clock}</span></div>}
        </Show>
        <For each={coming()} keyed={(pin) => pin.item.id}>{(pin) => <Pin pin={pin()} />}</For>
      </div>
    </div>
  )
}, "top")

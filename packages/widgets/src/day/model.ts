/** DAY — today across the page as one strip of hours with now marked on it.
 *  An item with a clock time today is a pin where its time falls; an item
 *  with only a day, or left from an earlier day, is a chip beside the strip,
 *  and a late one says how late. One to twelve items, none of a later day.
 *  At most one per dashboard. Every position is worked out here, so the
 *  drawing decides nothing. */
import { Schema } from "effect"

import { type Item, defineWidget } from "../kit.ts"
import { countRefusal, idsRefusal } from "../ids.ts"
import { dayOf, feltOn, pillOn, timeOf } from "../timeline/spine.ts"

const Data = Schema.Struct({ ids: Schema.Array(Schema.String) })

const DAY_MOST = 12
/** The hours the strip always shows; an item outside them widens it. */
const DAY_HOURS = { from: 7, to: 21 } as const
/** How much of the strip a pin's tag covers at most, as a share of its length: the drawing holds a tag to it. */
export const DAY_TAG = 0.22
/** Past this share of the strip a tag hangs to the left of its pin. */
const FLIP = 0.7

export interface DayPin {
  readonly item: Item
  /** Its clock, `HH:MM`. */
  readonly time: string
  /** How far along the strip it stands, from 0 to 1. */
  readonly at: number
  /** Its tag hangs to the left. */
  readonly flip: boolean
  /** How high it stands, from 0. */
  readonly lane: number
}
export interface DayChip {
  readonly item: Item
  /** `1 day late`, for an item of an earlier day. */
  readonly late?: string
}
export interface DayView {
  /** The day drawn, `YYYY-MM-DD`. */
  readonly today: string
  /** The heading over the strip. */
  readonly title: string
  /** The first and the last hour of the strip. */
  readonly from: number
  readonly to: number
  /** Every second hour from `from`, with how far along the strip it stands. */
  readonly hours: ReadonlyArray<{ readonly label: string; readonly at: number }>
  /** How much of the strip a pin's tag covers at most, as a share of its length. */
  readonly tag: number
  /** The items with no clock time today: the late ones first, then the rest, each in the order sent. */
  readonly chips: ReadonlyArray<DayChip>
  /** The items with a clock time today, in time order. */
  readonly pins: ReadonlyArray<DayPin>
  /** How many heights the pins use, at least one. */
  readonly lanes: number
}

/** The minutes into its day a clock names, or nothing for text that is no clock. */
const minutesOf = (clock: string | undefined): number | undefined => {
  const match = clock === undefined ? null : /^(\d{2}):(\d{2})$/.exec(clock)
  if (match === null) return undefined
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined
}

/** HOW FAR ALONG a strip a clock stands, 0 to 1, or nothing when it is outside the strip's hours. */
export const alongOf = (clock: string, strip: Pick<DayView, "from" | "to">): number | undefined => {
  const minutes = minutesOf(clock)
  if (minutes === undefined) return undefined
  const along = (minutes - strip.from * 60) / ((strip.to - strip.from) * 60)
  return along < 0 || along > 1 ? undefined : along
}

/**
 * THE HEIGHT EACH PIN STANDS AT, so no tag covers another. A tag covers
 * {@link DAY_TAG} of the strip at most: to the right of its pin, or to the left
 * once the pin is past {@link FLIP}. Pins whose tags hang right are seated
 * latest first, then the flipped ones earliest first, and each stands one
 * height above the highest pin already seated whose tag its own would meet.
 * So among pins that hang the same way, an earlier one's stem never runs
 * through a later one's tag. There is no most: a crowded hour makes a tall strip.
 */
const seatedOf = (clocked: ReadonlyArray<{ readonly item: Item; readonly time: string; readonly at: number }>): ReadonlyArray<DayPin> => {
  const spans = clocked.map((one) => {
    const flip = one.at > FLIP
    return { ...one, flip, start: flip ? one.at - DAY_TAG : one.at, end: flip ? one.at : one.at + DAY_TAG }
  })
  const order = [
    ...spans.filter((one) => !one.flip).sort((a, b) => b.at - a.at),
    ...spans.filter((one) => one.flip).sort((a, b) => a.at - b.at),
  ]
  const seated: Array<{ readonly start: number; readonly end: number; readonly lane: number }> = []
  const lane = new Map<string, number>()
  for (const one of order) {
    const taken = Math.max(-1, ...seated.filter((other) => one.start < other.end && one.end > other.start).map((other) => other.lane)) + 1
    seated.push({ start: one.start, end: one.end, lane: taken })
    lane.set(one.item.id, taken)
  }
  return spans.map(({ item, time, at, flip }) => ({ item, time, at, flip, lane: lane.get(item.id) ?? 0 }))
}

export const day = defineWidget<typeof Data.Type, typeof Data.Type, DayView>({
  kind: "day",
  seat: "top",
  title: "Day",
  description: `Today across the page as a strip of hours with now marked on it. Takes one to ${DAY_MOST} ids of items whose time is today or earlier: one with a clock time today is pinned at its hour, and one with only a day, or left from an earlier day, stands beside the strip. No item of a later day. At most one per page.`,
  input: Data,
  data: Data,
  accept(input, lookup, draft) {
    if (draft.some((stored) => stored.kind === day.kind)) return { ok: false, refused: "This page already has its day; send one at most." }
    const today = dayOf(lookup.today)
    const refused = countRefusal(input.ids.length, 1, DAY_MOST, "items")
      ?? idsRefusal(input.ids, lookup)
      ?? input.ids.filter((id) => lookup.item(id)?.at === undefined).map((id) => `The item ${JSON.stringify(id)} has no time, so it cannot go on the day.`)[0]
      ?? input.ids.filter((id) => dayOf(lookup.item(id)!.at!) > today).map((id) => `The item ${JSON.stringify(id)} is on a later day; put it on a timeline.`)[0]
    return refused === undefined ? { ok: true, data: input } : { ok: false, refused }
  },
  placed: (data) => data.ids.map((id) => ({ id })),
  view(data, lookup) {
    const today = dayOf(lookup.today)
    const items = data.ids.flatMap((id) => {
      const item = lookup.item(id)
      return item?.at === undefined || dayOf(item.at) > today ? [] : [item]
    })
    if (items.length === 0) return undefined
    const clocks = items.flatMap((item) => {
      const time = dayOf(item.at!) === today ? timeOf(item.at!) : undefined
      const minutes = minutesOf(time)
      return time === undefined || minutes === undefined ? [] : [{ item, time, minutes }]
    }).sort((a, b) => a.minutes - b.minutes)
    const from = Math.min(DAY_HOURS.from, ...clocks.map((one) => Math.floor(one.minutes / 60)))
    const to = Math.max(DAY_HOURS.to, ...clocks.map((one) => Math.min(Math.floor(one.minutes / 60) + 1, 24)))
    const pins = seatedOf(clocks.map((one) => ({ item: one.item, time: one.time, at: (one.minutes - from * 60) / ((to - from) * 60) })))
    const clocked = new Set(clocks.map((one) => one.item.id))
    const chips = items.filter((item) => !clocked.has(item.id)).map((item): DayChip => {
      const felt = feltOn(item.at!, today)
      const late = felt.standing === "late" ? pillOn(item.at!, felt) : undefined
      return late === undefined ? { item } : { item, late }
    })
    return {
      today, title: "Today", from, to,
      hours: Array.from({ length: Math.floor((to - from) / 2) + 1 }, (_, index) => from + index * 2)
        .map((hour) => ({ label: String(hour).padStart(2, "0"), at: (hour - from) / (to - from) })),
      tag: DAY_TAG,
      chips: [...chips.filter((chip) => chip.late !== undefined), ...chips.filter((chip) => chip.late === undefined)],
      pins,
      lanes: Math.max(1, ...pins.map((pin) => pin.lane + 1)),
    }
  },
})

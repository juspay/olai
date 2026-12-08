import { createMemo, Show } from "solid-js"

import { ENTRY_INK, ENTRY_SHAPE, HEAD_ACTION } from "olai-plugin-layout/entry"
import { RailButton } from "@olai/ui-primitives/RailButton.tsx"
import { Tip } from "@olai/web/client/Tip.tsx"
import { Link, useRouter } from "olai-plugin-navigation/routing"
import { useToday } from "./clock.ts"

import { TESTID } from "../testids.ts"
import { Calendar } from "./calendar/Calendar.tsx"
import { calendarOpen, setCalendarOpen } from "./calendar/fold.ts"
import { shortDay } from "./calendar/month.ts"
import { day, dayRoute, todayRoute } from "./routes.ts"


/**
 * THE `Today` ROW, and the month folded under it.
 *
 * One row in the column's first doors, under **Now**: `Today` on the left and
 * the date on the right, a link to today's page — where today's cell in the
 * month goes. The chevron beside it is a separate button that opens the month
 * in place below the row and shuts it again; whether it is open is this
 * browser's preference (`./calendar/fold.ts`), shut by default.
 *
 * Two controls rather than one row that does both, because they are two
 * different wishes — go to today, or look at the month — and a row that
 * navigated AND unfolded would do the second to everybody who wanted only the
 * first.
 */
export function TodayEntry() {
  const router = useRouter()
  const today = useToday()
  const open = createMemo(() => {
    const value = day.value(router.route())
    return value === null ? undefined : "today" in value ? today() : value.date
  })
  const grid = "journal-month"
  return (
    <div class="mb-1" data-testid={TESTID.calendarRow} data-open={String(calendarOpen())}>
      <div class="flex items-center gap-1">
        <Link
          route={dayRoute(today())}
          class={`${ENTRY_SHAPE} ${ENTRY_INK} min-w-0 flex-1`}
          testid={TESTID.calendarToday}
          current={open() === today()}
          tip={today()}
          // WHICH DAY TODAY IS, in full. The row draws `Today` and the short
          // day; the date itself was the anchor's `title`, which answered a
          // pointer and nothing else. The name keeps both drawn words and
          // adds the date, so the tip stays a convenience.
          label={`Today, ${shortDay(today())}, ${today()}`}
        >
          Today
          <span class="ml-auto shrink-0 pl-2 text-label tabular-nums text-muted" data-testid={TESTID.calendarTodayDate}>
            {shortDay(today())}
          </span>
        </Link>
        <Tip text={calendarOpen() ? "Hide month" : "Show month"}>
          <button
            type="button"
            class={HEAD_ACTION}
            data-testid={TESTID.calendarToggle}
            aria-expanded={calendarOpen() ? "true" : "false"}
            aria-controls={grid}
            aria-label={calendarOpen() ? "Hide month" : "Show month"}
            onClick={(event) => {
              // The sidebar body puts the phone drawer away on any click that
              // bubbles to it; unfolding the month is not leaving.
              event.stopPropagation()
              setCalendarOpen(!calendarOpen())
            }}
          >
            <svg viewBox="0 0 16 16" class={["size-3.5 transition-transform duration-100", { "rotate-90": calendarOpen() }]} aria-hidden="true" fill="currentColor">
              <path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1 0 1.06l-4 4a.75.75 0 1 1-1.06-1.06L9.44 8 6.22 4.28a.75.75 0 0 1 0-1.06z" />
            </svg>
          </button>
        </Tip>
      </div>
      <Show when={calendarOpen()}>
        <div id={grid}>
          <Calendar today={today()} open={open()} />
        </div>
      </Show>
    </div>
  )
}

/**
 * THE JOURNAL'S ICON ON THE RAIL — today, and only today.
 *
 * It drew two: today's page and the agenda, with the owed mark as a dot on the
 * second. The agenda's door is the **Now** row's now, dot and all
 * (`./agenda/entry.tsx` fills the seat that row offers), so what is left here
 * is the one door this row still owns.
 */
export function JournalRail() {
  const router = useRouter()
  return (
    <>
      {/* The rail is glyphs alone, so each tip is where the word is drawn —
          and each `label` beside it is the same door said to a reader who is
          not hovering, which is what keeps a tip a convenience. */}
      <Tip text="Today">
        <RailButton
          testid={TESTID.railCalendar}
          label="Open today"
          href={router.routes.href(todayRoute)}
        >
          <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="currentColor">
            <path d="M3.5 2A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 12.5 2h-1V1a.75.75 0 0 0-1.5 0v1h-4V1A.75.75 0 0 0 4.5 1v1h-1zM3.5 6h9v6.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5V6z" />
          </svg>
        </RailButton>
      </Tip>
    </>
  )
}

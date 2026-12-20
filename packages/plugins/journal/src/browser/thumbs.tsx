/**
 * THE JOURNAL'S THUMB — today's page, in the phone's bottom bar
 * (`olai-plugin-layout`'s `layout.thumbs`).
 *
 * It drew two: today and the agenda, the second carrying the owed count. The
 * agenda's button is the **Now** button now, with the same count on it, drawn
 * by the Now plugin out of the seat this row fills
 * (`./agenda/entry.tsx`) — so the bottom bar has one door onto what is owed
 * rather than two.
 */
import { Thumb } from "olai-plugin-layout/thumb"
import { useRouter } from "olai-plugin-navigation/routing"

import { TESTID } from "../testids.ts"
import { useToday } from "./clock.ts"
import { day, dayRoute } from "./routes.ts"

export function TodayThumb() {
  const router = useRouter()
  const today = useToday()
  const open = () => {
    const value = day.value(router.route())
    return value !== null && ("today" in value || value.date === today())
  }
  return (
    <Thumb label="Today" testid={TESTID.thumbToday} href={router.routes.href(dayRoute(today()))} current={open()}>
      <svg viewBox="0 0 16 16" class="size-5" aria-hidden="true" fill="currentColor">
        <path d="M3.5 2A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 12.5 2h-1V1a.75.75 0 0 0-1.5 0v1h-4V1A.75.75 0 0 0 4.5 1v1h-1zM3.5 6h9v6.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5V6z" />
      </svg>
    </Thumb>
  )
}

import { defineAppRoute, type Route } from "olai-plugin-navigation/routes"
import { nowPartRoute } from "olai-plugin-dashboard/route"

import { journalWire } from "./wire.ts"
import type { AgendaPageRequest, DayPageRequest } from "../wire.ts"

type DayPage = { readonly today: true } | { readonly date: string }

export const day = defineAppRoute<DayPage, DayPageRequest>({
  claims: [
    { kind: "exact", path: "/today" },
    { kind: "prefix", path: "/d/" },
  ],
  parse: (pathname) => {
    if (pathname === "/today") return { today: true }
    if (!pathname.startsWith("/d/")) return null
    try {
      return { date: decodeURIComponent(pathname.slice(3)) }
    } catch {
      return null
    }
  },
  href: (page) => "today" in page ? "/today" : `/d/${encodeURIComponent(page.date)}`,
  breadcrumb: (page) => "today" in page ? "Today" : page.date,
  narrowable: true,
  request: (page, today) => {
    return { kind: "day", date: "today" in page ? today : page.date }
  },
  stream: {
    use: (input) => journalWire().streams.day.use(input),
  },
})

/**
 * `/agenda` — THE ADDRESS, kept, answering somewhere else.
 *
 * The page it named was retired: what is owed is a PART of the Now page now
 * (`./agenda/Part.tsx`), so this claim's job is to hand its reader over, filter
 * and all — which is what navigation's `answersWith` is
 * (`olai-plugin-navigation/routes`). An old link, a bookmark and a pinned
 * `/agenda?q=is%3Atodo` all land on the part, unfolded and in view, narrowed
 * by what they were narrowed by.
 *
 * NAVIGATION HONOURS IT ONLY WHILE NOW IS SERVED, which is why the claim keeps
 * a face of its own: with the Now row switched off there is no part to answer
 * with, and the honest answer is the one a page says about any absent row
 * (`../browser.tsx`'s `AgendaFace`) rather than a page that could not be drawn.
 *
 * THE READING STAYS — `request` and `stream` are untouched, because the part
 * asks the same question of the same stream. What left is the page that drew
 * the answer.
 */
export const agenda = defineAppRoute<Record<never, never>, AgendaPageRequest>({
  claims: [{ kind: "exact", path: "/agenda" }],
  parse: (pathname) => pathname === "/agenda" ? {} : null,
  href: () => "/agenda",
  breadcrumb: () => "Agenda",
  narrowable: true,
  answersWith: (_value, filter) => nowPartRoute("agenda", filter),
  request: (_value, today) => ({ kind: "agenda", today }),
  stream: {
    use: (input) => journalWire().streams.agenda.use(input),
  },
})

export const dayRoute = (date: string): Route => day.to({ date })
export const todayRoute: Route = day.to({ today: true })
/** Where the agenda now IS: the Now page with its Agenda part unfolded. */
export const agendaRoute: Route = nowPartRoute("agenda")

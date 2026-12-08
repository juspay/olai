/**
 * THE KIT, DRAWN WITH INVENTED DATA — one sample call per widget of the
 * catalogue, taken through the kit's own acceptance and drawn by the kit's
 * own drawings to plain HTML. The website's widget page is made of this:
 * `./preview.write.ts` saves it as `website/src/generated/widgets.json`, and
 * `./preview.test.ts` fails when that file is not what the kit draws now.
 *
 * Everything here is invented, from the docs' cast. Nothing here is on the
 * app's graph: the writer and the test are its only readers.
 */
import { renderToString } from "@solidjs/web"

import { CATALOGUE } from "./catalogue.ts"
import { accept, CAPS, type Draft, type Item, type Lookup, shownOf, toolsOf } from "./kit.ts"
import { LENGTHS } from "./sentence.ts"
import { DRAWINGS } from "./solid/catalogue.ts"
import { WidgetGrid } from "./solid/Grid.tsx"
import type { LinkComponent } from "./solid/Line.tsx"

/** The day the samples are drawn for, a Wednesday, and the instant. */
export const SAMPLE_TODAY = "2026-08-12"
export const SAMPLE_NOW = "2026-08-12T08:40"

export const SAMPLE_ITEMS: ReadonlyArray<Item> = [
  { id: "chats:tiles", label: "tiles for the kitchen", detail: "asks: white or green?", source: "Chats", tone: "notice" },
  { id: "agenda:worktop", label: "order the worktop", source: "Agenda", tone: "alarm", at: "2026-08-11", trail: "house › kitchen" },
  { id: "agenda:tiles", label: "choose the tiles", source: "Agenda", at: "2026-08-12", trail: "house › kitchen" },
  { id: "agenda:bins", label: "put the bins out", source: "Agenda", at: "2026-08-12T19:30" },
  { id: "agenda:electrician", label: "book the electrician", source: "Agenda", at: "2026-08-14", trail: "house › kitchen" },
  { id: "agenda:paint", label: "pick the paint", source: "Agenda", at: "2026-08-28", trail: "house › hall" },
  { id: "mail:quote", label: "worktop quote", detail: "bob@olai.example.com", source: "Mail", at: "2026-08-12T08:15" },
  { id: "mail:friday", label: "can the fitters come Friday?", detail: "carol@olai.example.com", source: "Mail", at: "2026-08-11T17:40" },
  { id: "calendar:measure", label: "measure the kitchen", detail: "at home", source: "Calendar", at: "2026-08-12T09:00" },
  { id: "calendar:callback", label: "the electrician rings back", source: "Calendar", at: "2026-08-12T09:30" },
  { id: "calendar:joiner", label: "fitting with the joiner", detail: "invitation from bob", source: "Calendar", tone: "notice", at: "2026-08-12T16:00" },
  { id: "calendar:delivery", label: "cabinets delivery", detail: "front door", source: "Calendar", at: "2026-08-13T10:00" },
]

/** How many lines each sample list holds, for a tile that counts a list. */
const WAITING: Readonly<Record<string, number>> = { Chats: 1, Agenda: 5, Mail: 23, Calendar: 4 }

export const SAMPLE_LOOKUP: Lookup = {
  item: (id) => SAMPLE_ITEMS.find((one) => one.id === id),
  waiting: (source) => WAITING[source],
  today: SAMPLE_TODAY,
}

/** ONE CALL PER WIDGET, by kind, as an agent sends it. A widget added to the
 *  catalogue with no sample here fails `./preview.test.ts`. */
export const SAMPLE_CALLS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  headline: { text: "The worktop order is a day late and the fitters come Friday. Bob sent his quote this morning, and the joiner wants an answer about four o'clock." },
  day: { ids: ["agenda:worktop", "agenda:tiles", "calendar:measure", "calendar:callback", "calendar:joiner", "agenda:bins"] },
  focus: { id: "agenda:worktop", why: "Late since yesterday, and nothing else can be fitted until it is ordered." },
  list: { title: "Answer these", items: [
    { id: "chats:tiles", why: "The agent is stopped until you choose." },
    { id: "mail:quote", why: "The price you were waiting for." },
    { id: "mail:friday", why: "Carol needs a yes or no today." },
    { id: "calendar:joiner", why: "An invitation you have not answered." },
  ] },
  timeline: { title: "After today", ids: ["calendar:delivery", "agenda:electrician", "agenda:paint"] },
  tally: { tiles: [
    { title: "need an answer", ids: ["chats:tiles", "mail:quote", "mail:friday", "calendar:joiner"] },
    { title: "late", ids: ["agenda:worktop"] },
    { title: "on today", ids: ["calendar:measure", "calendar:callback", "agenda:tiles", "calendar:joiner", "agenda:bins"] },
    { title: "later this week", ids: ["calendar:delivery", "agenda:electrician"] },
  ] },
}

/** A preview is looked at, never followed: a line is drawn as text, so the
 *  website's pictures hold no link. */
const Link: LinkComponent = (props) => <div class={props.class}>{props.children}</div>

/** `draft` with the sample call of `kind` added, or the refusal thrown. */
const taken = (draft: Draft, kind: string): Draft => {
  const answer = accept(CATALOGUE, draft, kind, SAMPLE_CALLS[kind], SAMPLE_LOOKUP)
  if (!answer.ok) throw new Error(`the sample ${kind} call was refused: ${answer.refused}`)
  return answer.draft
}

const drawn = (draft: Draft): string =>
  renderToString(() => <WidgetGrid shown={shownOf(CATALOGUE, draft, SAMPLE_LOOKUP)} drawings={DRAWINGS} Link={Link} now={SAMPLE_NOW} />)

export interface Preview {
  readonly today: string
  readonly caps: typeof CAPS
  readonly lengths: typeof LENGTHS
  /** Each widget alone: its tool's own words, where it stands on a board, its sample call, its drawing. */
  readonly widgets: ReadonlyArray<{ readonly kind: string; readonly title: string; readonly description: string; readonly seat: "top" | "main" | "side"; readonly call: Readonly<Record<string, unknown>>; readonly html: string }>
  /** Every sample on one page, in the catalogue's order. */
  readonly page: string
}

export const previewOf = (): Preview => ({
  today: SAMPLE_TODAY,
  caps: CAPS,
  lengths: LENGTHS,
  widgets: toolsOf(CATALOGUE).map((tool) => ({
    kind: tool.name, title: tool.title, description: tool.description,
    seat: DRAWINGS.find((one) => one.kind === tool.name)?.seat ?? "main",
    call: SAMPLE_CALLS[tool.name] ?? {}, html: drawn(taken([], tool.name)),
  })),
  page: drawn(CATALOGUE.reduce<Draft>((draft, widget) => taken(draft, widget.kind), [])),
})

/** Where the website keeps it, and the exact text kept there. */
export const PREVIEW_FILE = new URL("../../../website/src/generated/widgets.json", import.meta.url)
export const previewText = (): string => `${JSON.stringify(previewOf(), null, 2)}\n`

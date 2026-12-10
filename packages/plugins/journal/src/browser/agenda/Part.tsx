/**
 * THE AGENDA, ON THE NOW PAGE — the journal's own part of a page another
 * plugin draws.
 *
 * It is what `/agenda` was (`AgendaPage.tsx`, retired with the page): every
 * past day that still owes something, oldest first; today; and the next days
 * that hold anything — the same reading, whole, from the same stream. What
 * changed is where it is drawn and who draws the line: the Now page offers a
 * seat per source (`olai-plugin-now/contract`'s `nowPart`) and the
 * widget kit owns the line of time (`@olai/widgets/solid`'s `Spine`), which
 * reads the days, the distances, the silences and the pills off each line's
 * own `at`. Nothing about what is owed moved; the drawing did.
 *
 * ## Folded, and why the fold is a line rather than a heading
 *
 * Folded it is ONE line — `Agenda`, and what is owed and coming said in the
 * words the sidebar's own row says them in (`./owed.ts`'s `phraseOf`). That
 * line IS this source's line in **Also waiting**, which is why a source with a
 * part has none there: two lines counting one list is the page disagreeing
 * with itself. Unfolded it is the filter box and the whole line of time.
 *
 * The fold is this browser's, remembered across reloads and followed across
 * its tabs (`./fold.ts`), and FOLDED by default: the count beside **Now**
 * already says something is owed. Arriving through **Go to Agenda**, a
 * reminder or `/agenda` unfolds it and brings it into view — which is what
 * `arrived` is.
 *
 * ## The box narrows this and nothing else
 *
 * The box is outlines' own, taken from the seat it offers
 * (`olai-plugin-outlines/filter-box`) rather than copied: same input, same
 * grammar, same refusals and the same `No matches of 57`. What it is asked
 * about is THIS part's page request, so a query typed here takes rows off this
 * part and leaves the agent's widgets, the other sources' lines and every
 * count exactly as they were. The query lives in the address
 * (`/now/agenda?q=…`), so a narrowed part is a link.
 *
 * With the outlines row switched off there is nobody in that seat and no box
 * is drawn — and the part still draws, because what is owed is the journal's
 * answer and not outlines'.
 *
 * ## What a row keeps
 *
 * The kit's line places the title, the day, the distance and the pill. What
 * those places HOLD is this part's wherever the kit's own reading of a row is
 * too plain, and each rides one of the kit's three seats: the title is drawn
 * by outlines (`olai-plugin-outlines`' `titles`), because a title is markdown
 * and `#tags` rather than a string — a row written `[Dated target](/#abc123)`
 * is a link on this page as it is in its outline; the trail of ancestors is
 * the quiet second line (a task torn out of its outline still says what it is
 * about); and the control seat holds the waiting mark and the `•••` with the
 * row's own verbs, which is outlines' own control over the same node
 * (`olai-plugin-outlines`' `datedMenus`). A held finger on a phone opens it —
 * and never on the title, which is a link to follow (`./menu/door.ts` leaves
 * one to the browser).
 */
import { Spine } from "@olai/widgets/solid"
import { feltOn, type Item, lineOfTime } from "@olai/widgets"
import type { DayEntry } from "@olai/format"
import type { PartProps } from "olai-plugin-now/contract"
import type { Drawn } from "olai-plugin-outlines/page"
import { filterBox } from "olai-plugin-outlines/filter-box"
import { datedMenus, pageReadings, titles } from "olai-plugin-outlines/contract"
import { useNarrowed } from "olai-plugin-outlines/filter"
import { lighting } from "olai-plugin-outlines/filter-values"
import { useRouter } from "olai-plugin-navigation/routing"
import { Dynamic } from "@solidjs/web"
import { type Accessor, createEffect, createMemo, Show } from "solid-js"

import { Tip } from "@olai/web/client/Tip.tsx"
import { HEAD_ACTION } from "olai-plugin-layout/entry"

import { TESTID } from "../../testids.ts"
import { useToday } from "../clock.ts"
import { readLocation } from "../locations.ts"
import { dayRoute } from "../routes.ts"
import { journalWire } from "../wire.ts"
import { agendaRows, comingIn, owedIn } from "./items.ts"
import { agendaPartFolded, setAgendaPartFolded } from "./fold.ts"
import { partPhrase } from "./owed.ts"

/** Nothing to narrow — one value, because an unanswered part produces it on
 *  every frame and a fresh record would be a new value for the memo over it. */
const NOTHING: Drawn = { kind: "none" }

/** The id the fold's chevron points at, so the control and the region it
 *  controls are one thing rather than a button and a guess. */
const BODY_ID = "journal-agenda-part"

export function AgendaPart(props: PartProps) {
  const today = useToday()
  const router = useRouter()
  /** The question this part asks, and the one the box is asked about: the day
   *  the reader is standing on, which `/agenda` never spelled either. */
  const request = createMemo(() => {
    const day = today()
    return day === "" ? null : { kind: "agenda" as const, today: day }
  }, { equals: (was, is) => was?.today === is?.today })
  const answer = journalWire().streams.agenda.use(request)
  /** The whole reading, before any query takes rows out of it — the
   *  denominator the box counts against. */
  const held = createMemo<Drawn>(() => {
    const shows = answer()?.shows
    return shows === undefined || shows.kind !== "agenda" ? NOTHING : { kind: "agenda", agenda: shows.agenda }
  })
  const counted = () => {
    const drawn = held()
    return drawn.kind === "agenda" ? drawn.agenda : undefined
  }
  const said = () => {
    const agenda = counted()
    return agenda === undefined ? "" : partPhrase(owedIn(agenda), comingIn(agenda))
  }

  // ARRIVING THROUGH THE ADDRESS unfolds it and brings it into view — once per
  // arrival, so a reader who folds it again while standing here is not fought
  // with on the next frame.
  let box: HTMLElement | undefined
  createEffect(() => props.arrived, (arrived) => {
    if (!arrived) return
    setAgendaPartFolded(false)
    box?.scrollIntoView({ block: "start" })
  })

  const Body = (body: { readonly drawn: Accessor<Drawn> }) => {
    const rows = createMemo(() => {
      const drawn = body.drawn()
      return drawn.kind === "agenda" ? agendaRows(drawn.agenda) : []
    })
    /** The line each row is, and the row it came from — one walk, because the
     *  kit's control seat is handed an item and the verbs are about the node
     *  behind it. */
    const entries = createMemo(() => new Map(rows().map((row) => [row.shows.node.id, row])))
    const items = createMemo<ReadonlyArray<Item>>(() => rows().map((row) => lineOf(row, today())))
    const line = createMemo(() => lineOfTime(items(), today()))
    const control = () => readLocation(datedMenus)[0]?.value
    /**
     * WHAT THE KIT'S CONTROL SEAT HOLDS: the row's verbs, drawn by whoever
     * occupies `outlines.dated-menu`, about the entry this line came from.
     *
     * NAMED HERE rather than written into the `<Spine>` below, and every read
     * inside a `<Show>` whose children the kit keeps: the control owns an open
     * menu, a half-typed panel and the listeners it put on the row, and a seat
     * rebuilt on each republish would take all three down while somebody was
     * using them. The entry is looked up afresh as the reading moves, so what
     * the menu acts on is this row as it stands.
     */
    const Seat = (seat: { readonly item: Item; readonly row: Accessor<HTMLElement | undefined> }) => (
      <Show when={control()}>
        {(Control) => (
          <Show when={entries().get(seat.item.id)}>
            {(dated) => <Dynamic component={Control()} dated={dated()} row={seat.row} />}
          </Show>
        )}
      </Show>
    )
    /**
     * WHAT THE KIT'S LABEL SEAT HOLDS: the node's TITLE, drawn by whoever
     * occupies `outlines.title` — markdown and `#tags`, so a task written
     * `[Dated target](/#abc123)` is the link it was written as here exactly
     * as it is in the outline it lives in and on the day's own page. The kit
     * draws words, and a title is not words.
     *
     * The query's words are lit in it for the same reason: the box above
     * narrows these rows, so a row it selected says WHERE the words landed
     * (`olai-plugin-outlines`' `lighting`). With the outlines row switched
     * off there is nobody in the seat and the kit draws the title as the text
     * it is.
     */
    const title = () => readLocation(titles)[0]?.value
    const narrowed = useNarrowed()
    const Words = (words: { readonly item: Item }) => (
      <Show when={title()} fallback={<>{words.item.label}</>}>
        {(Title) => (
          <Show when={entries().get(words.item.id)}>
            {(dated) => (
              <Dynamic
                component={Title()}
                title={dated().shows.node.title}
                from={dated().shows.file}
                needles={lighting(narrowed, dated().shows.node.id)}
              />
            )}
          </Show>
        )}
      </Show>
    )
    const Line = () => (
      <Spine
        line={line()}
        // `Nothing due` IS A CLAIM ABOUT THE AGENDA, and a query that
        // selected none of it is a claim about the QUERY — which the box
        // makes in its own words (`No matches of 3`). A part saying both
        // would be telling a reader nothing is late while three things are,
        // so the sentence is withheld over a filter, exactly as the page it
        // replaced withheld it.
        empty={props.filter.trim() === "" ? "Nothing due" : undefined}
        // EVERY FIELD READ IN JSX, never destructured here and never behind
        // a `<Show>`: the kit hands the address and the words over as
        // getters, and a `<Show>` draws its children untracked — so reading
        // either one there would move the untracked read into this row.
        // An address the kit has none for is a span, which is what a day
        // heading with no page behind it is.
        Link={(link) => (
          <Dynamic component={link.href === undefined ? "span" : "a"} href={link.href} class={link.class}>
            {link.children}
          </Dynamic>
        )}
        dayHref={(date) => router.routes.href(dayRoute(date))}
        Label={Words}
        Control={Seat}
      />
    )
    // THE READING THESE ROWS CAME OUT OF, around the whole line and ONCE
    // (`olai-plugin-outlines`' `pageReadings`): a title that is nothing but an
    // address is drawn as the page it names, and the `•••`'s **Wait for…**
    // panel names what a node already points at — both out of what this
    // page's ids are called, a table derived per reading rather than per row.
    //
    // The line is made INSIDE it — a component rather than an element built
    // here — because a context is resolved where a component is created.
    const reading = () => readLocation(pageReadings)[0]?.value
    return (
      <Show when={reading()} fallback={<Line />}>
        {(Reading) => <Dynamic component={Reading()} page={answer}><Line /></Dynamic>}
      </Show>
    )
  }

  const Box = () => readLocation(filterBox)[0]?.value

  return (
    <section
      ref={box}
      data-testid={TESTID.agendaPart}
      data-folded={String(agendaPartFolded())}
    >
      <div class="flex items-center gap-1 px-2">
        <Tip text={agendaPartFolded() ? "Show the agenda" : "Hide the agenda"}>
          <button
            type="button"
            class={HEAD_ACTION}
            data-testid={TESTID.agendaPartFold}
            aria-expanded={agendaPartFolded() ? "false" : "true"}
            aria-controls={BODY_ID}
            aria-label={agendaPartFolded() ? "Show the agenda" : "Hide the agenda"}
            onClick={() => setAgendaPartFolded(!agendaPartFolded())}
          >
            <svg viewBox="0 0 16 16" class={["size-3.5 transition-transform duration-100", { "rotate-90": !agendaPartFolded() }]} aria-hidden="true" fill="currentColor">
              <path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1 0 1.06l-4 4a.75.75 0 1 1-1.06-1.06L9.44 8 6.22 4.28a.75.75 0 0 1 0-1.06z" />
            </svg>
          </button>
        </Tip>
        <h2 class="m-0 font-sans text-caption font-semibold uppercase tracking-[0.08em] text-muted" data-testid={TESTID.agendaPartLine}>
          Agenda
          <Show when={said() !== ""}>
            <span class="ml-2 normal-case tracking-normal">{said()}</span>
          </Show>
        </h2>
      </div>
      <div id={BODY_ID}>
        <Show when={!agendaPartFolded()}>
          {/* The box, when outlines is here to draw one; the line of time
              either way. */}
          <Show when={Box()} fallback={<Body drawn={held} />}>
            {(Box) => (
              <Dynamic
                component={Box()}
                page={request}
                text={() => props.filter}
                onType={props.narrow}
                held={held}
                body={(drawn: Accessor<Drawn>) => <Body drawn={drawn} />}
              />
            )}
          </Show>
        </Show>
      </div>
    </section>
  )
}

/**
 * One owed row as a line on the kit's line of time.
 *
 * `source` is empty on purpose: every other list on this page says which
 * source a line came from, because the page mixes them; these lines are all
 * one source's and the part's own heading has already said which. The kit
 * draws no source element at all for an empty one.
 *
 * AND NO `href`, which is the old page's own reading of what an owed row is:
 * the line is the thing to be done, and the way to where it lives is the
 * `•••`'s **Zoom in**, as it has always been. A line that were a link would
 * also be a link a finger is held on — and holding one is the phone's only
 * door to that menu (`olai-plugin-outlines`' `menu/door.ts` leaves a link to
 * the browser), so the row would lose its verbs to gain a second way to the
 * node.
 *
 * THE `data-` FACTS ARE THE ROW'S OWN, passed through the kit untouched, so
 * what a row says about itself here is what it says in an outline and on a
 * day's page: which node, which file, what mark it carries, and what is in its
 * way.
 */
const lineOf = (row: DayEntry, today: string): Item => {
  const node = row.shows.node
  const trail = row.trail.map((one) => one.node.title).join(" › ")
  const blocked = row.blocked.map((one) => one.at.node.id).join(" ")
  return {
    id: node.id,
    label: node.title,
    source: "",
    at: row.date,
    tone: feltOn(row.date, today).standing === "late" ? "alarm" : "quiet",
    ...(trail === "" ? {} : { trail }),
    data: {
      // The suite finds a node by this pair wherever one is drawn, so the part
      // is a page of nodes to it rather than a fourth thing to learn.
      testid: "node",
      "node-id": node.id,
      file: row.shows.file,
      ...(row.status === undefined ? {} : { status: row.status }),
      ...(blocked === "" ? {} : { blocked }),
    },
  }
}

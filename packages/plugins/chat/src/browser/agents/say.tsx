/**
 * SAY TO A CHAT — the palette's quick send: one step that says something to a
 * chat without opening it.
 *
 * ## Three doors, one step
 *
 * **Say** on a row of **Chats** opens the step aimed at that row's chat; the
 * palette row **Say to a chat** and `Cmd`/`Ctrl` + `U` open the CHOOSING step,
 * which lists the awake chats in the list's order and lights none of them:
 * nothing is aimed until the person aims it (`unchosen`). There is no second
 * box: all three end in the step below.
 *
 * ## What it holds
 *
 * NO CONVERSATION OF ITS OWN AND NO SEAT. While it is aimed it holds a lease
 * on the conversation chat's activation already holds for every awake chat
 * (`./reading.ts`'s `awakeLeases`): asked for by the same key, so opening the
 * box subscribes to nothing and fetches nothing. The lease is what lets a chat
 * that falls asleep under the box still be sent to — the send asks for the
 * conversation to be opened, which wakes it — and it goes when the step does.
 *
 * WHILE IT IS AIMED THE CHAT COUNTS AS WATCHED, as a conversation drawn on a
 * page does: the box joins it as a view (`joinConversation`), so its reply is
 * read and nothing chimes for it.
 *
 * ITS WORDS ARE THE CHAT'S. What is typed is the conversation's own draft,
 * shared with the chat's own box (`../chat/message-draft.ts`'s `draftIn`).
 */
import { createEffect, createMemo, createSignal, For, onSettled, Show, untrack, type Accessor } from "solid-js"
import type { PaletteGroup, PaletteItem, PaletteValue } from "olai-plugin-navigation/contract"
import { atOnce } from "@olai/web/client/settled.ts"
import { sameList } from "@olai/web/client/same.ts"
import { DOT } from "@olai/web/client/readout.ts"
import { agentIn, type AgentStanding, type AskEntry } from "olai-plugin-chat/wire"

import { TESTID } from "../../testids.ts"
import type { Conversing } from "../../sessions.ts"
import { draftIn } from "../chat/message-draft.ts"
import { Entry } from "../chat/Entry.tsx"
import { openScope, type Chat } from "../chat/state.ts"
import { AroundRows } from "../chat/Around.tsx"
import { createFollower, HoldProvider } from "../chat/follow.ts"
import { READING_AREA } from "../chat/reading-area.ts"
import { navigation, palette } from "../navigation.ts"
import type { Roster } from "./answered.tsx"
import { chatsOf } from "./chats-order.ts"
import { focusAgent } from "./focus.ts"
import { agentReadings, joinConversation, type AgentReadings } from "./reading.ts"
import { rowUnsent, unsentWords } from "../chat/unsent.ts"
import { conversingAt, heldTurns, leaseChat } from "./held-chat.ts"
import { answerHeld, deliver } from "./deliver.ts"
import { asleepChat, LOOK, sendable } from "./roster.ts"
import { heldWhole, liveAsk, sayLine, sayMeaning } from "./say-line.ts"

/** The palette row's id — the path `showAt` opens the choosing step by. */
export const SAY_ROW = "chat-say"
/** ...and the id of one chat's row in it, the second step of the path. */
export const sayChoice = (key: string): string => `say-${key}`

/** A conversation's draft, the one its own box reads. */
const draftOf = (readings: AgentReadings, to: Conversing) => draftIn(readings.ui(to).messages, to)

/** What a chat is called, as its row in **Chats** calls it. */
const nameOf = (agents: Roster, key: string): string => {
  const row = agents.at(key)
  return row === undefined ? key : agents.named(row).name
}

/** How a chat stands, as its dot in **Chats** says it. */
function StateDot(props: { readonly standing: AgentStanding | undefined }) {
  return <Show when={props.standing}>{(standing) =>
    <span class={`${DOT} ${LOOK[standing()].dot} mr-1.5 inline-block align-middle`} role="img"
      aria-label={LOOK[standing()].label} data-testid={TESTID.chatSayDot} data-standing={standing()} />}</Show>
}

/** Go where a press on the chat's row goes. */
const goToChat = (agents: Roster, key: string): void => {
  const nav = navigation()
  const row = agents.at(key)
  if (nav === undefined || row === undefined) return
  focusAgent(nav, row)
}

/** Close the palette and go where a press on the chat's row goes. */
const openChat = (agents: Roster, key: string): void => {
  palette()?.close()
  goToChat(agents, key)
}

/**
 * A QUESTION THE CHAT IS WAITING ON, as the box draws it: its words, and —
 * when it is one set of choices — the choices, one press each, answered
 * through the held conversation's own `answer`, the path the form uses. A
 * press answers and the box stays. A question with more than that (several
 * parts, or options with previews) is not cut down: its words, and the way
 * into the chat.
 */
function SayQuestion(props: { readonly entry: AskEntry; readonly chat: Chat; readonly open: () => void }) {
  const whole = createMemo(() => heldWhole(props.entry.ask), { name: "say.question" })
  const [sending, setSending] = createSignal(false)
  const choose = (field: string, value: string) => {
    if (sending()) return
    setSending(true)
    void answerHeld(props.chat, props.entry.id, field, value).then(() => setSending(false))
  }
  return <div class="rounded-control border border-rule p-2" data-testid={TESTID.chatSayQuestion}
    data-entry-id={props.entry.id} data-whole={whole() === null ? "false" : "true"}>
    <p class="m-0 text-body font-medium text-ink">{props.entry.text}</p>
    <Show when={whole()} fallback={
      <p class="m-0 mt-1 text-label text-muted">
        This question has more than this box can show.{" "}
        <button type="button" class="cursor-pointer text-accent hover:underline" data-testid={TESTID.chatSayQuestionOpen}
          onMouseDown={(event) => event.preventDefault()} onClick={() => props.open()}>Open this chat</button>{" "}
        to answer it.
      </p>}>{(held) =>
      <>
        <div class="mt-2 flex flex-wrap gap-2">
          <For each={held().field.choices}>{(choice) =>
            <button type="button"
              class="flex h-8 items-center rounded-control border border-rule px-3 text-label text-ink hover:bg-ink/5 disabled:opacity-60"
              data-testid={TESTID.chatSayChoice} data-value={choice.value} disabled={sending()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(held().field.key, choice.value)}>
              {choice.label}
            </button>}</For>
        </div>
        <p class="m-0 mt-1 text-caption text-muted">Press one, or type your own answer and press Enter.</p>
      </>}</Show>
  </div>
}

/**
 * THE LAST TWO TURNS, IN FULL, drawn by the transcript's own row, live: a
 * message sent appears at once, a reply is drawn as it is written, and the
 * area follows the newest line unless the person has scrolled up. It reads
 * the held conversation and asks the server for nothing.
 *
 * FOLLOWING IS THE CHAT PANE'S RULE, not a copy of it (`../chat/follow.ts`):
 * a send that drops the oldest turn from the top makes the area shorter for a
 * moment, and the browser's move to fit is not the person scrolling up. The
 * area is a reading area (`../chat/reading-area.ts`), so the rows' hidden
 * labels stay inside it, and it states no height: it takes what the palette's
 * box has left for this step's body.
 */
function Turns(props: { readonly chat: Chat; readonly open: () => void }) {
  const turns = heldTurns(props.chat)
  let area: HTMLDivElement | undefined
  // THE ROWS' ELEMENT TWICE: as a plain value for the follower's reads from
  // scroll events and observers, where nothing tracks, and as a signal for
  // what grows, so the follower binds once it is drawn.
  let rows: HTMLElement | undefined
  const [inner, setInner] = createSignal<HTMLElement>()
  const follower = createFollower({ scroller: () => area, rows: () => rows, content: inner, shown: () => true })
  return <HoldProvider value={follower.hold}>
    {/* NO FLOOR: the area takes what the box has left and gives all of it
        in a short window, so its padding is the rows', not its own. */}
    <div ref={(element) => { area = element }} class={`${READING_AREA} min-h-0 px-4`}
      data-testid={TESTID.chatSayTurns}>
      <div ref={(element) => { rows = element; setInner(element) }} class="flex flex-col gap-2 py-2">
        <Show when={turns().earlier}>
          <p class="m-0 text-caption text-muted" data-testid={TESTID.chatSayEarlier}>Earlier messages are in the chat itself.</p>
        </Show>
        <For each={turns().keys}>{(key) => {
          const entry = props.chat.entry(key)
          return <Show when={entry()}>{(row) =>
            <Show when={liveAsk(row())}
              fallback={<Entry entry={row()} chat={props.chat} />}>
              {(asked) => <SayQuestion entry={asked()} chat={props.chat} open={props.open} />}
            </Show>}</Show>
        }}</For>
      </div>
    </div>
  </HoldProvider>
}

/**
 * THE STEP'S OWN FACE while it is aimed: the last two turns, the line above
 * `Enter`, and the way into the chat. Drawn by the palette in its own owner,
 * so the view it takes goes when the step does. The conversation is the one
 * the step holds while it is open (its `open`, below), not a lease of its own.
 */
function SayBody(props: { readonly agents: Roster; readonly at: string; readonly chat: Accessor<Chat | null> }) {
  const chat = () => props.chat()
  // WATCHED while the box is open on it: its reply is read here.
  joinConversation(agentReadings, () => props.at, chat, () => true)
  const line = createMemo(() => {
    const row = props.agents.at(props.at)
    const held = chat()
    const talking = held === null ? null : agentIn(held.state())
    const meaning = sayMeaning(row?.standing, talking ?? null)
    return sayLine(meaning, nameOf(props.agents, props.at), talking?.name ?? row?.engine ?? "The agent")
  }, {
    name: "say.line",
    // THE SAME LINE IS NOT NEWS. The chat's state is read whole here, and a
    // fresh start under the box moves it frame after frame (a message held
    // for it says *starting*) while the line it means stays the same.
    equals: (a, b) => a.meaning === b.meaning && a.chat === b.chat && a.before === b.before && a.after === b.after && a.loud === b.loud,
  })
  return <div class="flex min-h-0 flex-1 flex-col border-t border-rule" data-testid={TESTID.chatSay} data-chat={props.at}>
    {/* WHAT THE TRANSCRIPT'S ROWS READ FROM AROUND THEM, opened as every host
        of them opens it (`../chat/Around.tsx`), with what the chat belongs to
        off its roster row. */}
    <Show when={chat()} keyed>{(held) => <AroundRows chat={held} about={props.agents.at(props.at)?.kind}>
      <Turns chat={held} open={() => openChat(props.agents, props.at)} />
    </AroundRows>}</Show>
    {/* ANNOUNCED WHEN IT CHANGES (`role="status"`, polite): a reader who
        cannot see the line still hears that the chat started working, fell
        asleep or asked something. The loud lines are loud by more than a
        colour: a warning glyph before them and a heavier weight, which a
        reader with no colour still sees — the glyph drawn by CSS so the
        line's words are the line's words. */}
    <p role="status" aria-live="polite"
      class={`m-0 shrink-0 px-4 py-2 text-label text-ink ${line().loud ? "bg-doing/10 font-medium before:mr-1.5 before:content-['⚠']" : ""}`}
      data-testid={TESTID.chatSayLine} data-meaning={line().meaning} data-loud={line().loud ? "true" : "false"}>
      {line().before}<b class="font-semibold">{line().chat}</b>{line().after}
    </p>
    <div class="flex shrink-0 justify-end px-4 pb-2">
      <button type="button" class="cursor-pointer text-caption text-accent hover:underline"
        data-testid={TESTID.chatSayOpen}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => openChat(props.agents, props.at)}>
        Open this chat ›
      </button>
    </div>
  </div>
}

/** The chat a step holds when chat's activation holds nothing. */
const NO_CHAT: Accessor<Chat | null> = () => null

/**
 * ONE CHAT'S STEP: a line typed to it, sent through the conversation chat's
 * activation holds. `Enter` sends and stays, the line emptied; a refusal is
 * said in the palette's own line and the words stay. With nothing typed it
 * does nothing.
 */
const aimedLevel = (agents: Roster, key: string): PaletteValue<Accessor<Chat | null>> => {
  return {
    kind: "value",
    get placeholder() { return `Say something to ${nameOf(agents, key)}` },
    mark: () => <StateDot standing={agents.at(key)?.standing} />,
    /** THE CHAT'S OWN DRAFT, read when the step opens — or the words a step
     *  left for a chat that was not open when it closed (below). */
    get initial() {
      const readings = agentReadings()
      const to = conversingAt(agents, key)
      if (readings === undefined) return ""
      const drafted = to === null ? "" : untrack(() => draftOf(readings, to).text())
      return drafted !== "" ? drafted : unsentWords()?.now(rowUnsent(key)) ?? ""
    },
    /** WHAT THE STEP HOLDS WHILE IT IS OPEN: the chat's conversation, leased
     *  and read, so the body draws it and the submit sends through it. */
    open: (scope) => {
      const readings = agentReadings()
      if (readings === undefined) return NO_CHAT
      const chat = leaseChat(() => readings, agents, key)
      // THE LEASE IS HELD WHILE THE STEP IS OPEN, drawn or not: a memo nobody
      // reads is never run, so the step reads it, and a chat that falls asleep
      // under the box still has the conversation a send wakes it through.
      createEffect(chat, () => {}, { name: "say.lease" })
      // WHAT IS TYPED IS THE CHAT'S DRAFT, written as it is typed, so the
      // chat's own box holds the same words. Words a step left for this chat
      // while it was not open (below) are the box's again once it shows them:
      // one home for them at a time (`../chat/unsent.ts`).
      const words = unsentWords()
      const left = rowUnsent(key)
      let last: Conversing | null = null
      createEffect(() => ({ text: scope.typed(), to: conversingAt(agents, key) }), ({ text, to }) => {
        if (to === null) return
        last = to
        draftOf(readings, to).set(text)
        words?.taken(left, text)
      }, { name: "say.draft" })
      // ...AND WORDS LEFT IN A BOX AIMED AT A CHAT THAT IS NOT OPEN — asleep,
      // or refused a seat — leave its conversation for the activation's
      // keeping, and go to the chat's own box when it opens (`./Page.tsx`).
      // A draft held only in the conversation's UI would go with that UI,
      // which nothing holds while the chat is shut. That hand-back writes the
      // conversation's draft and the unsent words, which outlive the step, so
      // it is the undo of the step's settled step. The `say.draft` apply runs
      // first: a step disposed between the two leaves its words in the
      // conversation's draft, where the step and the chat's own box still read
      // them. `leave` untracks its own reads.
      onSettled(() => () => {
        const to = last
        if (to === null) return
        words?.leave(left, readings.ui(to).messages, to, () => {
          const state = chat()?.state()
          return state !== undefined && openScope(state) !== null
        })
      })
      return chat
    },
    get submitLabel() { return `Send to ${nameOf(agents, key)}, stay here` },
    /** THE SECOND WAY, `⌘Enter` / `Ctrl+Enter` or its button: send, then go
     *  where a press on the chat's row goes. */
    second: { get label() { return `Send and open ${nameOf(agents, key)}` } },
    body: (chat) => <SayBody agents={agents} at={key} chat={chat} />,
    submit: async (text, _option, signal, second, held) => {
      const words = text.trim()
      // WITH NOTHING TYPED, Enter does nothing, and the second way opens the
      // chat, sending nothing — as **Open this chat** does.
      //
      // THE SECOND WAY GOES, AND THE PALETTE CLOSES ON THE ANSWER, as it does
      // for any submit that does not keep it open: one door shuts it, and the
      // step's own cleanup runs after the send has answered.
      if (words === "") {
        if (!second) return { keepOpen: true }
        goToChat(agents, key)
        return {}
      }
      const chat = held()
      if (chat == null) return { keepOpen: true, said: { tone: "alarm", text: `${nameOf(agents, key)} has no conversation to send to.` } }
      const delivered = await deliver(chat, key, words)
      if (signal.aborted) return {}
      // WHAT WENT IS NO LONGER A DRAFT; what did not go stays the chat's own.
      const to = conversingAt(agents, key)
      const readings = agentReadings()
      if (delivered.went && to !== null && readings !== undefined) draftOf(readings, to).set("")
      // THE SECOND WAY OPENS THE CHAT EITHER WAY. A refused send's reason is on
      // the conversation, as for a send refused there, and its words go to the
      // chat's own box: the step's cleanup leaves them for a chat that is not
      // open, and the chat's page takes them when it opens.
      if (second) {
        goToChat(agents, key)
        return {}
      }
      if (!delivered.went) return { keepOpen: true, said: { tone: "alarm", text: delivered.why } }
      return { keepOpen: true, clear: true }
    },
  }
}

/** The rows the choosing step offers: the awake chats, in the list's order. */
const awakeChats = (agents: Roster) =>
  chatsOf(agents).seated.filter(sendable)

/** What the choosing step says while no chat is awake, typed or not. */
const NONE_AWAKE = "No chat is awake. Only awake chats are offered."

/** The words typed, lowercased, each one its own needle; spaces of any kind
 *  part them and are never one. */
const wordsOf = (typed: string): ReadonlyArray<string> =>
  typed.toLowerCase().split(/\s+/).filter((word) => word !== "")

/**
 * THE CHOOSING STEP: every awake chat, in the order of **Chats**, each with
 * how it stands and the last line it said. NOTHING IS LIT when it opens; a
 * letter narrows the list and lights the first match, `↓` lights the first.
 *
 * EVERY TYPED WORD, ON ITS OWN AND IN ANY ORDER, must be in the chat's name or
 * in the line under it: `cabinets order` finds *order the new cabinets*, and
 * `walnut` finds the chat whose last line says it. When typing finds nothing
 * the palette draws {@link PaletteGroup.unmatched} in the hint's place.
 *
 * WHAT LIVES HOW LONG. The step object lives as long as chat's palette row;
 * what is typed lives for one opening. So the typed text is read only inside
 * `children`, whose memos die with the opening, and the hint and the line for
 * nothing found answer from the roster alone.
 */
const choosingLevel = (agents: Roster): PaletteGroup => {
  /** One step per chat, kept while this row is: a chat aimed at, gone back
   *  from and aimed at again is the same step. */
  const levels = new Map<string, PaletteValue>()
  const levelFor = (key: string) => {
    let level = levels.get(key)
    if (level === undefined) { level = aimedLevel(agents, key); levels.set(key, level) }
    return level
  }
  /** Whether any chat is awake, asked one way by both lines below so they
   *  say {@link NONE_AWAKE} together. It sorts nothing: the list's order is
   *  only the rows' business. */
  const anyAwake = () => agents.rows().some(sendable)
  return {
    kind: "group",
    unchosen: true,
    placeholder: "Which chat?",
    get hint() {
      if (!anyAwake()) return NONE_AWAKE
      const asleep = agents.rows().filter(asleepChat).length
      return asleep === 0 ? "Awake chats only." : `Awake chats only. ${asleep} asleep ${asleep === 1 ? "is" : "are"} not offered.`
    },
    get unmatched() {
      return anyAwake() ? "No awake chat matches" : NONE_AWAKE
    },
    children: (scope) => {
      /** Every awake chat as a row, built when the chats change and never on
       *  a key: its haystack is its name and the line under it. HELD STILL
       *  while it holds the same rows: a row is reused while its words stand,
       *  so such a list is the one the palette already drew. */
      const offered = createMemo<ReadonlyArray<PaletteItem>>((previous = []) =>
        awakeChats(agents).map((row): PaletteItem => {
          const label = agents.named(row).name
          const hint = LOOK[row.standing].label
          const place = row.said?.text
          const was = previous.find((item) => item.id === sayChoice(row.id))
          if (was !== undefined && was.label === label && was.hint === hint && was.place === place) return was
          return {
            id: sayChoice(row.id),
            label,
            mark: () => <StateDot standing={row.standing} />,
            hint,
            ...(place === undefined ? {} : { place }),
            action: { kind: "level", level: levelFor(row.id) },
            taking: atOnce,
            search: `${label}\n${place ?? ""}`.toLowerCase(),
          }
        }), { name: "say.offered", equals: sameList })
      /** The words typed. HELD STILL while they read the same: `coast` and
       *  `COAST ` are one search, so they list the same rows. */
      const words = createMemo(() => wordsOf(scope.typed()), { name: "say.words", equals: sameList })
      /** The rows listed: those holding every word. HELD STILL while they are
       *  the same rows in the same order, which are the offered ones and never
       *  fresh: `coa` then `coas` hands back the list already drawn. */
      return createMemo(() => {
        const needles = words()
        const rows = offered()
        return needles.length === 0 ? rows : rows.filter((item) => needles.every((word) => item.search.includes(word)))
      }, { name: "say.chats", equals: sameList })
    },
  }
}

/** THE PALETTE ROW, **Say to a chat**: opens the choosing step. */
export const sayRow = (agents: Roster): PaletteItem => ({
  id: SAY_ROW,
  label: "Say to a chat",
  hint: "Send without opening it",
  action: { kind: "level", level: choosingLevel(agents) },
  taking: atOnce,
  search: "say to a chat send message tell agent quick",
})

/** Open the quick send: the choosing step, or aimed at one chat. */
export const openSay = (key?: string): void => {
  // NO TEXT: an aimed step opens holding the chat's own draft.
  palette()?.showAt(key === undefined ? [SAY_ROW] : [SAY_ROW, sayChoice(key)])
}

import { createSignal, lazy, Loading, Show } from "solid-js"
import { type MenuOpening, openingOfPress } from "@olai/web/client/menu-focus.ts"
import { memoryOf } from "@olai/format"
import { ALARM_PILL, QUIET_PILL } from "@olai/web/client/pill.ts"
import { TARGET } from "@olai/ui-primitives/touch.ts"
import { LINE_VERB } from "./verb.ts"
import { createSaying } from "@olai/web/client/saying.ts"
import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import type { AgentChoice } from "olai-plugin-chat/wire"
import { useAgents } from "./answered.tsx"
import type { Row } from "./roster.ts"
import { LAYER } from "@olai/web/client/layer.ts"
import { createConfirming } from "@olai/web/client/confirming.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { freshStartQuestion, startFreshChat } from "./fresh-start.ts"
import { isPast as movedOn } from "./past.ts"
import { TESTID } from "../../testids.ts"
import type { Conversing } from "../../sessions.ts"

/** The engine menu, loaded on the first press that needs it — the same lazy
 *  door the other two engine pickers use. */
const EngineMenu = lazy(() => import("./EngineMenu.tsx"))

/**
 * The node's fresh-start gesture is independent of which of its sessions the
 * reader has open.
 *
 * ## WHAT THE PENDING GUARD IS FOR, and what it must not be for
 *
 * It guards PHYSICAL REPEAT PRESSES: two presses of one engine are one fresh
 * start, and the second would mint a conversation nobody asked for. It used to
 * guard rather more than that — the control was disabled for the whole life of
 * the request — and since a start may now WAIT FOR A DOWNLOAD, that locked the
 * node for minutes: a person who picked an agent olai had to fetch could not
 * pick another one until the fetch was over, which is the one thing a person
 * does when they realise they are waiting.
 *
 * So the guard is per ENGINE now. A press naming the engine already starting
 * is the repeat and is refused; a press naming another is a change of mind and
 * is served at once, while the first start carries on behind it (chat's own
 * permits are taken after the wait, `../../chat.ts`'s `using`, and the node's
 * seat readies its program before taking its own, `../../scoped.ts`'s
 * `startAgentSession`). When the first one's download lands it opens nothing:
 * the agent picked last is the one the conversation keeps (`../../chat.ts`'s
 * `gesture`). The control says it is busy either way (`aria-busy`), and is
 * disabled only where a press could not mean anything else: a machine with
 * one engine on it.
 */
export function FreshStart(props: {
  readonly agent: Row
  /** Whether the press sits on a zoomed page (over layer) rather than a row. */
  readonly page?: boolean
}) {
  const saying = createSaying()
  const [menu, setMenu] = createSignal<{ readonly at: HTMLElement; readonly opening: MenuOpening } | null>(null)
  const agents = useAgents()
  const confirm = createConfirming(() => JSON.stringify([props.agent.id, props.agent.engine, props.agent.session]))
  /** WHICH ENGINES THIS NODE HAS A START IN FLIGHT FOR — a list, because a
   *  change of mind leaves two, and the one thing that is refused is a second
   *  start of an engine already starting. */
  const [running, setRunning] = createSignal<ReadonlyArray<string>>([])
  const starting = () => running().length > 0
  const repeating = (engine: string) => running().includes(engine)
  /** ...and the one press that cannot mean another engine: the node's own,
   *  where the machine offers nothing else to pick. */
  const alone = () => agents.only() !== null || agents.engines().length < 2
  const [chosen, setChosen] = createSignal("")
  let trigger: HTMLButtonElement | undefined
  const ask = (engine: string): void => {
    if (repeating(engine) || confirm.where() === "asking") return
    setChosen(engine)
    confirm.ask()
  }
  const cancel = (): void => {
    confirm.drop()
    trigger?.focus()
  }

  /** The fresh start itself, on whichever engine the press named — the shared
   *  gesture ({@link ./fresh-start.ts}), with this face's question in front of
   *  it and this face's said-line under it. */
  const fresh = (engine: string): void => {
    if (repeating(engine) || confirm.where() !== "asking") return
    setRunning((were) => [...were, engine])
    confirm.begin()
    const node = props.agent.id
    const previous: Conversing | null = props.agent.session === null
      ? null
      : { agent: props.agent.engine, session: props.agent.session }
    saying.say(undefined)
    void (async () => {
      // The node still bound to what it was bound to when this was pressed is
      // the only node a refusal may send the reader back to — asked of the one
      // predicate that knows a conversation is a PAIR ({@link ./past.ts}).
      const failure = await startFreshChat(node, engine, previous, () =>
        previous !== null && !movedOn(previous, props.agent) ? previous : null)
      setRunning((were) => were.filter((one) => one !== engine))
      confirm.done()
      // The completed history revision refreshes this tab and its siblings.
      if (failure !== null) saying.say({ tone: "alarm", text: failure.message, kind: failure._tag })
    })()
  }

  const pressed = (event: MouseEvent): void => {
    if ((starting() && alone()) || confirm.where() === "asking") return
    if (agents.only() !== null || agents.engines().length === 0) {
      // Preserve the node's engine. A withdrawal must refuse this request,
      // never silently move its conversation onto a surviving engine.
      ask(props.agent.engine)
      return
    }
    setMenu({ at: event.currentTarget as HTMLElement, opening: openingOfPress(event) })
  }

  /** Current engine first; all other standings retain bundle order. Opening
   * the menu is not consent to move the node to whichever engine sorts first. */
  const ordered = (): ReadonlyArray<AgentChoice> => {
    const engines = agents.standings()
    const current = engines.find(engine => engine.id === props.agent.engine)
    return current === undefined
      ? engines
      : [current, ...engines.filter(engine => engine.id !== current.id)]
  }

  /** WHAT SURVIVES A FRESH START, named by whatever keeps it. A node's memory
   *  is the rows under it and is counted; a NOTE'S memory is the note itself,
   *  which the old sentence counted as "0 rows" — wrong, and the opposite of
   *  the reassurance this sentence exists to give. A node with nothing under
   *  it yet is counted no better: "keeping memory in 0 rows" is arithmetic
   *  where a person wants a plain fact, so it says the plain fact. */
  const keeping = (): string => props.agent.kind === "note"
    ? `keeping the note ${agents.named(props.agent).name} as its memory`
    : props.agent.memory === 0
      ? "and there is nothing under it yet to keep"
      : `keeping memory in ${memoryOf(props.agent)}`

  return <span class="relative">
    {/* WHERE THE MEMORY GOES. "Fresh start" does not say that the memory
        survives the new chat, and that is the whole reason a person presses
        it rather than closing the chat — so the sentence is in the button's
        own name, after the visible words, as well as under the pointer. */}
    <Tip text={`Start over, ${keeping()}`}>
      <button ref={trigger} type="button" class={LINE_VERB} data-testid={TESTID.chatFreshSession}
        data-agent={props.agent.id} disabled={starting() && alone()} aria-busy={starting() ? "true" : "false"}
        onClick={pressed}>Fresh start<span class="sr-only"> — start over, {keeping()}</span></button>
    </Tip>
    <Show when={confirm.where() === "asking"}>
      <span role="group" aria-label="Confirm fresh start" class="block max-w-sm whitespace-normal text-label"
        onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancel() } }}>
        <span>{freshStartQuestion(agents.named(props.agent).name)}</span>
        <span class="mt-2 flex gap-2">
          {/* A FINGER'S SIZE BELOW `md`, both: the one that ends the chat
              stands beside the one that keeps it. */}
          <button type="button" class={`${ALARM_PILL} inline-flex items-center ${TARGET} md:min-h-0`} onClick={() => fresh(chosen())}>Start fresh chat</button>
          <button type="button" class={`${QUIET_PILL} inline-flex items-center ${TARGET} md:min-h-0`}
            ref={element => queueMicrotask(() => { if (element.isConnected) element.focus() })}
            onClick={cancel}>Cancel</button>
        </span>
      </span>
    </Show>
    <Show when={saying.said()}>{said => <SaidLine said={said()} testid={TESTID.chatFreshSaid} class="mt-1 text-label" />}</Show>
    {/* THE BOUNDARY IS DRAWN WITH THE LINE, not with the menu: one made the
        moment a press lands has never revealed, so it shows its fallback for
        the few milliseconds the chunk takes — a flicker under the pointer.
        Revealed once, it holds the change instead. */}
    <Loading><Show when={menu()}>
      {(anchor) => <EngineMenu layer={props.page ? LAYER.over : LAYER.row} anchor={anchor().at} opening={anchor().opening}
        engines={ordered()} pick={engine => { setMenu(null); ask(engine) }} close={() => setMenu(null)} />}
    </Show></Loading>
  </span>
}

/** Model selection uses ACP configuration, including on adapters with no /model command. */
import { TARGET, TARGET_BOX, THUMB_FIELD_TEXT } from "@olai/ui-primitives/touch.ts"
import { createEffect, createMemo, createSignal, flush, For, Show } from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"
import { agentIn } from "olai-plugin-chat/wire"
import { createInlinePicker } from "@olai/web/client/inlinePicker.ts"
import { LAYER } from "@olai/web/client/layer.ts"
import { listKey } from "@olai/web/client/keys.ts"
import { createCursor } from "@olai/ui-primitives/cursor.ts"
import { TESTID } from "../../testids.ts"
import { type Offered, visibleModels } from "./model-filter.ts"
import type { Setting } from "@kolu/acp/wire"
import type { Chat } from "./state.ts"
import { type Hang, hangDown, hangFrom } from "./hang.ts"

/** `foot` is a line at the foot of the screen (a chat page's status bar,
 *  `../agents/AgentLine.tsx`): the list opens to whichever side has the room,
 *  cut to it (`./hang.ts`). */
export function Model(props: { readonly chat: Chat; readonly name: string; readonly foot?: boolean }) {
  const state = () => props.chat.state()
  const [pending, setPending] = createSignal(false)
  const [hang, setHang] = createSignal<Hang>()
  /**
   * THE LIST GOES WHEN WHAT IT WOULD WRITE TO IS GONE, as a predicate over
   * the opening rather than an effect: the pick's address is the agent and
   * the session it was opened against, and a turn starting, a send in flight
   * or a different conversation underneath makes it an address this menu
   * cannot spend. Latched per opening by `inlinePicker.ts` — the agent going
   * idle again does not bring back a menu nobody is looking at.
   */
  const picker = createInlinePicker({
    opening: () => ({ agent: agentIn(state())?.id, session: state().session?.id }),
    stale: (at) => props.chat.pendingSends() > 0 || state().status !== "idle"
      || at.agent !== agentIn(state())?.id || at.session !== state().session?.id,
  })
  const disabled = () => pending() || props.chat.pendingSends() > 0 || state().status !== "idle" || state().session === null

  // THE FILTER IS THE OPENING'S OWN: created inside the `<Show>` that draws
  // the list, so shutting throws it away with the DOM and the next opening
  // starts empty — a query that outlived its list would narrow a menu the
  // person can no longer see it in (see `@olai/web`'s `inlinePicker.ts`). It
  // is NOT the open-arm payload the way `./Wake.tsx`'s is: the arm here is
  // the pick's address (`{agent, session}`), the rows are the agent's own
  // static config, and the query is a thing SAID to the box while it is up —
  // presentational, nothing to recompute — so a local signal that dies with
  // the list is the load-bearing lifetime, exactly the invariant the wake
  // strip's `opening: () => ""` encodes in its shape.
  /** What the open list is narrowed BY, and the cursor over what it offers. */
  const ModelFilter = () => {
    const [query, setQuery] = createSignal("")
    // BY WHAT IT OFFERS, not by the array: the agent's config arrives as a
    // store frame and a frame that moved nothing still hands back a fresh
    // list, so an identity gate here never closes and the whole menu — every
    // row, its cursor and its scroll — is rebuilt on each one.
    const visible = createMemo(() => visibleModels(state().models, query()),
      { equals: (was, now) => was.length === now.length && was.every((one, at) => one.value === now[at]?.value && one.name === now[at]?.name) })
    const cursor = createCursor(() => visible().length)

    const selected = createMembership(() => [cursor.at()])

    const key = (event: KeyboardEvent): void => {
      switch (listKey(event)) {
        case "next":
          event.preventDefault()
          cursor.step(1)
          return
        case "prev":
          event.preventDefault()
          cursor.step(-1)
          return
        case "take":
          // CLAIMED whenever there is something to take — the shortlist's own
          // rule (`olai-plugin-search`'s `Shortlist.tsx`): a list on screen
          // owns its Enter, and an empty one has nothing to claim. ESCAPE is
          // the picker's, not the box's: `./dismissOn` answers it and puts
          // the caret back on the trigger.
          if (visible().length > 0) {
            event.preventDefault()
            pick(visible()[cursor.at()], { back: true })
          }
          return
        default:
          return
      }
    }

    /** TAKE a row — the one thing a click and Enter both do, in one function
     *  so the two cannot drift: same guard, same shut, same send.
     *
     *  `back` is the GESTURE's, not the row's: the caret goes back to the
     *  trigger only for the key it can reach, by the dismissal's own rule
     *  (`@olai/web`'s `dismiss.ts`). It goes at CONFIRMATION rather than at
     *  the press: while the send is in flight the trigger is `disabled()` and
     *  a focus placed then would be thrown off it again at once. */
    const pick = (model: Offered | undefined, opts?: { back?: boolean }): void => {
      if (model === undefined) return
      const at = picker.showing()
      if (at?.agent === undefined || at.session === undefined) return
      picker.shut()
      setPending(true)
      props.chat.setModel(at.agent, at.session, model.value, () => {
        setPending(false)
        if (!opts?.back) return
        // ...AFTER THE FLUSH THAT ENABLES THE TRIGGER. `disabled` is written
        // from `pending` one line up and a write is on screen only once a
        // flush lands, so a focus placed before it goes to a button that is
        // still disabled and is simply dropped. This is the send's answer
        // arriving, not an effect, so it may flush there and then.
        flush()
        picker.focusTrigger()
      })
    }

    return (
      <>
        <li>
          <input type="search" aria-label="Filter models" data-testid={TESTID.chatModelFilter}
            class={`block w-full rounded-control bg-transparent px-2 py-1 text-label text-ink outline-none placeholder:text-muted ${THUMB_FIELD_TEXT} ${TARGET} md:min-h-0`}
            placeholder="Filter"
            // Enter TAKES the model under the cursor and shuts the list
            // (`key`'s `"take"` arm, above), which is a choice being made
            // rather than a search being run — so `done`, not `search`. A
            // model name is an identifier (`claude-sonnet-4-5`), so the
            // phone's capital and its autocorrect go off with the spell
            // checker: all three would be rewriting what is being matched.
            enterkeyhint="done"
            autocorrect="off"
            autocapitalize="none"
            spellcheck="false"
            // The caret goes here as the list attaches — it was opened to be
            // typed in. `queueMicrotask` for the reason every panel in this
            // client uses one: the element is not in the document when the
            // ref runs.
            ref={(box) => queueMicrotask(() => box.focus())}
            value={query()}
            onInput={(event) => {
              setQuery(event.currentTarget.value)
              // A keystroke is a NEW question, so the answer to the last one
              // is not where anybody's eye is (`@olai/ui-primitives`'s
              // `cursor.ts`).
              cursor.top()
            }}
            onKeyDown={key} />
        </li>
        <For each={visible()} fallback={
          <li data-testid={TESTID.chatModelNone} class="px-2 py-1 text-label text-muted">
            No model matches "{query().trim()}"
          </li>
        }>
          {(model, index) => {
            let button: HTMLButtonElement | undefined
            createEffect(() => selected(index()), here => { if (here) button?.scrollIntoView({ block: "nearest" }) })
            return <li>
              <button type="button" ref={button}
                class={["block w-full rounded-control px-2 py-1 text-left text-label hover:bg-rule", TARGET, "md:min-h-0", { "bg-rule": selected(index()) }]}
                aria-selected={selected(index()) ? "true" : "false"}
                onPointerEnter={() => cursor.to(index())}
                onClick={() => pick(model)}>
                {model.name}
              </button>
            </li>
          }}
        </For>
      </>
    )
  }

  const choose = (setting: Setting, value: string | boolean): void => {
    const at = picker.showing()
    if (disabled() || at?.agent === undefined || at.session === undefined) return
    setPending(true)
    props.chat.setSetting(at.agent, at.session, setting.id, value, () => setPending(false))
  }

  return (
    <Show when={state().models.length > 0 || state().settings.length > 0}
      fallback={<span data-testid={TESTID.chatModel}>{props.name}</span>}>
      <button type="button" ref={picker.setTrigger} disabled={disabled()}
        class={`truncate text-left hover:text-accent disabled:cursor-default ${TARGET_BOX} md:min-h-0 md:min-w-0`}
        aria-label="Change model" aria-expanded={picker.open() ? "true" : "false"} onClick={(event) => {
          // Hung from the line's box: whichever side has room on a status bar,
          // and down everywhere else — cut, either way, to the room the bars
          // at the foot of the page leave (`./hang.ts`).
          if (!picker.open()) {
            const line = event.currentTarget.offsetParent ?? event.currentTarget
            setHang(props.foot ? hangFrom(line) : hangDown(line))
          }
          picker.toggle()
        }}>
        <span data-testid={TESTID.chatModel}>{props.name}</span>
        <span aria-hidden="true"> ▾</span>
      </button>
      <Show when={picker.open()}>
        <ul ref={picker.listRef()} aria-label="Models"
          class={["absolute inset-x-3", { "bottom-full mb-1": hang()?.up === true, "top-full mt-1": hang()?.up !== true },
            LAYER.page, "max-h-80 list-none overflow-y-auto rounded-surface border border-rule bg-panel p-1 shadow-raised"]}
          style={hang() === undefined ? undefined : { "max-height": `min(20rem, ${hang()?.room}px)` }}>
          <Show when={state().models.length > 0}>
            <ModelFilter />
          </Show>
          {/* EVERY CONTROL EXCEPT THE MODEL'S, which the filter above already
              is. The agent advertises its model picker as a setting like any
              other and the client marks it `kind: "model"` and puts it first
              (`@kolu/acp-client`'s `settingsIn`), so the row has to be taken
              out here rather than simply drawn: a conversation would otherwise
              offer its model twice, once as a filtered list and once as a
              select, and a person pressing either would have no way to know
              they are the same control. */}
          <For each={state().settings.filter((setting) => setting.kind !== "model")}>
            {(setting) => (
              <li class="border-t border-rule/60 px-2 py-2">
                <label class="flex items-center justify-between gap-3 text-label">
                  <span>{setting.name}</span>
                  <Show when={setting.kind === "choice" ? setting : undefined} fallback={
                    <input type="checkbox" aria-label={setting.name}
                      class={`${TARGET_BOX} md:min-h-0 md:min-w-0`}
                      checked={setting.value === "true"} disabled={disabled()}
                      onChange={(event) => { const value = event.currentTarget.checked; event.currentTarget.checked = setting.value === "true"; choose(setting, value) }} />
                  }>
                    {(select) => <select aria-label={select().name} value={select().value ?? ""}
                      disabled={disabled()} class={`max-w-40 rounded-control border border-rule bg-panel px-1 py-1 ${TARGET_BOX} md:min-h-0 md:min-w-0`}
                      onChange={(event) => { const value = event.currentTarget.value; event.currentTarget.value = select().value ?? ""; choose(setting, value) }}>
                      {/* THE ONE `title` THIS APP KEEPS, and it is kept
                          because an `<option>` can hold nothing else. A
                          `<select>`'s content model admits `<option>`,
                          `<optgroup>` and `<hr>` and nothing more, so the
                          `<span>` `Tip` wraps a control in may not stand here;
                          `Tip` measures `firstElementChild`'s rectangle, and a
                          closed select's options have no box at all, which is
                          the all-zeros read its own comment calls the tip in
                          the corner of the window; and the opened list is
                          drawn by the platform, over the page, where no node
                          of ours can be. Folding the description into the
                          option's words is the other candidate and it costs
                          more than it buys: the closed box is `max-w-40` and
                          shows the SELECTED option, so every model would read
                          as a truncated sentence instead of its name.
                          `title` on an `option` is mapped to the accessible
                          DESCRIPTION (HTML-AAM), so unlike a bare `<span>`
                          this element really does hand the words to a reader —
                          which is the whole reason the attribute is wrong
                          everywhere else and right here. */}
                      <For each={select().choices}>{(choice) =>
                        <option value={choice.value} title={choice.hint ?? undefined}>{choice.label}</option>
                      }</For>
                    </select>}
                  </Show>
                </label>
                <Show when={setting.description}>
                  <p class="mt-1 whitespace-normal text-caption text-muted">{setting.description}</p>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </Show>
  )
}

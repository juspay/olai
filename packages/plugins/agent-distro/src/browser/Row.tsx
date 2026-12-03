/**
 * THE AGENT-DOWNLOADS ROW'S OWN FACE — one line per agent this machine has a
 * copy of, and a **Look now** button on each.
 *
 * This is drawn INSIDE the plugins panel's row, in the extra area under the
 * hint (`olai-plugin-plugin-inspector`'s `plugins.row` slot), which is why it
 * owns no layout of its own: the panel owns the grid, the switch, the
 * environment readings and the confirm, and this owns the one thing the panel
 * cannot know — which agents arrived, when, and whether the last look for a
 * newer one got anywhere.
 *
 * ## What one line says, and why in that order
 *
 * The agent's name, the version its copy answered `--version` with, when that
 * copy arrived, and how the last look ended. A person opens this row for one
 * of two reasons: to check an agent is really there (the first three), or
 * because an agent is behaving like an old one and they want to know whether
 * olai has looked (the fourth). A look that has never happened draws nothing
 * rather than *never looked*, because an agent downloaded a moment ago has had
 * no reason to be looked at.
 *
 * ## The button is a person's impatience, and nothing else
 *
 * olai looks on upstream's own schedule when a conversation starts
 * (`../docs.md` says how often), so **Look now** exists for the person who has
 * just read that a new version is out. It is disabled while a download or a
 * look for that agent is running, because the policy drops a second look
 * anyway (`../harnesses.ts`) and a button that looked like it did nothing
 * would be worse than one that says it is busy.
 *
 * ## The cell is the server's, and this component never guesses
 *
 * A press returns as soon as the look has STARTED. Everything a person then
 * reads — the busy mark, the outcome, a newer copy's version once it has been
 * taken — comes off the cell the server writes.
 */

import { createSignal, For, Show, type Accessor } from "solid-js"
import { Effect } from "effect"

import { agoOf, createNow } from "@olai/web/client/ago.ts"

import { TESTID } from "../testids.ts"
import { ASKS, type Harnesses } from "../wire.ts"

/** The member of this plugin's sibling client this face spends: the one
 *  procedure its button calls, spelled structurally at the depth the client
 *  presents it, so a member renamed in `../wire.ts` is a type error here. */
export interface DistroClient {
  readonly procedures: {
    readonly look: {
      readonly now: (input: { readonly name: string }) => Effect.Effect<{ readonly refused: string | null }, unknown>
    }
  }
}

/** WHEN SOMETHING HAPPENED, in the app's own register — the same `agoOf` and
 *  `createNow` pair the commit pill and the mail row spend. This plugin stamps
 *  its records in epoch SECONDS (`../harnesses.ts`), and the phrase is read off
 *  milliseconds, so the one conversion lives here. A stamp that is not a time
 *  reads as `an unknown time`, which is the one thing a line must not draw
 *  beside a word like *fetched*. */
const whenOf = (seconds: number, now: number): string => agoOf(seconds * 1000, now) || "an unknown time"

export function DistroRow(props: {
  readonly harnesses: Accessor<Harnesses>
  readonly client: DistroClient
}) {
  /** The agent whose look is being asked for, between the press and the
   *  server's answer. The cell's own `busy` takes over the moment the policy
   *  has started looking, which is the next frame — this covers the call. */
  const [asking, setAsking] = createSignal<string | null>(null)
  /** The server's refusal of the last press, beside the line it was about. */
  const [refused, setRefused] = createSignal<{ readonly name: string; readonly why: string } | null>(null)
  const now = createNow()

  const press = (name: string): void => {
    if (asking() !== null) return
    setAsking(name)
    setRefused(null)
    // A FAILURE HERE is a defect or a dropped connection, and the only honest
    // thing to do then is stop saying the press is in flight. A refusal is an
    // answer, drawn under the line; what a look DID is on the cell.
    Effect.runPromise(props.client.procedures.look.now({ name })).then(
      (answer) => {
        setAsking(null)
        if (answer.refused !== null) setRefused({ name, why: answer.refused })
      },
      () => setAsking(null),
    )
  }

  return (
    <div class="flex flex-col gap-1.5">
      <Show
        when={props.harnesses().length > 0}
        fallback={<p class="text-label leading-relaxed text-muted">No agent downloaded yet.</p>}
      >
        <For each={props.harnesses()}>
          {(one) => (
            <div class="flex flex-col gap-1" data-testid={TESTID.distroHarness} data-harness={one.name}>
              <p class="text-label leading-relaxed text-muted">
                <span class="text-ink">{one.name}</span>
                <Show when={one.version}>{(version) => <span> {version()}</span>}</Show>
                <Show when={one.fetchedAt !== null}>
                  <span> · fetched {whenOf(one.fetchedAt ?? 0, now())}</span>
                </Show>
              </p>
              <Show when={one.look}>
                {(look) => (
                  <p
                    class={[
                      "text-label leading-relaxed",
                      { "text-alarm": ASKS[look().kind], "text-muted": !ASKS[look().kind] },
                    ]}
                    data-testid={TESTID.distroLookOutcome}
                    data-outcome={look().kind}
                  >
                    last looked {whenOf(look().at, now())}: {look().says}
                  </p>
                )}
              </Show>
              <Show when={refused()?.name === one.name ? refused() : null}>
                {(said) => (
                  <p class="text-label leading-relaxed text-alarm" data-testid={TESTID.distroLookRefused}>
                    {said().why}
                  </p>
                )}
              </Show>
              {/* ONLY A HELD COPY HAS A NEWER ONE TO LOOK FOR: a line for an
                  agent being downloaded for the first time has no button. */}
              <Show when={one.version !== null}>
                <div class="flex gap-1.5">
                  <button
                    type="button"
                    class="rounded-control border border-rule px-2 py-0.5 text-label"
                    disabled={one.busy || asking() === one.name}
                    data-testid={TESTID.distroLookNow}
                    data-harness={one.name}
                    onClick={() => press(one.name)}
                  >
                    Look now
                  </button>
                </div>
              </Show>
            </div>
          )}
        </For>
      </Show>
    </div>
  )
}

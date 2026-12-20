/**
 * A CONVERSATION'S **Alert on new mail** SWITCH — the conversation's choice,
 * kept by chat as this plugin's pick. The server's check reads every
 * conversation that has it on; a refusal to change it is said beside it.
 */

import { Effect } from "effect"
import type { WakeContext } from "olai-plugin-chat/slots"
import { createSignal, Show } from "solid-js"

import { TESTID } from "../testids.ts"

export function GoogleWake(props: WakeContext) {
  const [problem, setProblem] = createSignal<string>()
  const on = () => props.pick() === true
  return (
    <>
      <span class="text-muted">Alert on new mail</span>
      <span aria-hidden="true" class="text-muted">·</span>
      <button
        type="button"
        role="switch"
        aria-label="Alert on new mail"
        aria-checked={on() ? "true" : "false"}
        data-testid={TESTID.googleWakeSwitch}
        onClick={() => {
          setProblem(undefined)
          Effect.runFork(props.setPick(on() ? null : true).pipe(Effect.catch((error) => Effect.sync(() => setProblem(error.reason)))))
        }}>
        {on() ? "On" : "Off"}
      </button>
      <Show when={problem()}>
        <span role="alert">{problem()}</span>
      </Show>
    </>
  )
}

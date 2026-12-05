import { Effect } from "effect"
import { createSignal, Show } from "solid-js"
import type { WakeContext } from "olai-plugin-chat/slots"
import { TESTID } from "../testids.ts"
export function MailWake(props: WakeContext) {
  const [problem, setProblem] = createSignal<string>()
  return <><span class="text-muted">Alert on new mail</span><span aria-hidden="true" class="text-muted">·</span>
    <button type="button" role="switch" aria-label="Alert on new mail" aria-checked={props.pick() === true ? "true" : "false"} data-testid={TESTID.mailWakeSwitch} onClick={() => {
      setProblem(undefined)
      Effect.runFork(props.setPick(props.pick() === true ? null : true).pipe(Effect.catch(error => Effect.sync(() => setProblem(error.reason)))))
    }}>{props.pick() === true ? "On" : "Off"}</button>
    <Show when={problem()}><span role="alert">{problem()}</span></Show>
  </>
}

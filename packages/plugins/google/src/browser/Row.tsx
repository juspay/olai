/**
 * THE GOOGLE LINE'S OWN FACE IN THE PLUGINS PANEL — its sentence and its
 * buttons, drawn inside the row the panel already draws for this plugin.
 *
 *   - `absent` with both credentials set: what Connect does, and the redirect
 *     address to register with Google, then **Connect Google**.
 *   - `absent` with either credential unset: the two variables, named, and no
 *     button, because a Connect that can only fail teaches nothing.
 *   - `connected`: the address, when the token was last refreshed and the
 *     permissions granted, then **Disconnect**. A permission Google did not
 *     grant is said too, with **Reconnect**.
 *   - `fault`: the reason in the refuser's words, **Reconnect** when a press
 *     can reach Google and the fault is not a wait, and **Disconnect**.
 *
 * A refused press is this tab's own reading of one answer, drawn under the
 * buttons; everything else comes off the account cell the server writes.
 */

import { createSignal, For, Show, type Accessor } from "solid-js"
import { Effect, Result } from "effect"

import { agoOf, createNow } from "@olai/web/client/ago.ts"

import { TESTID } from "../testids.ts"
import { REDIRECT_PATH, type Account, type ServerRefusal } from "../wire.ts"
import { refusedLabel } from "./said.ts"

/** The procedures this face spends, at the depth the sibling client presents them. */
export interface GoogleClient {
  readonly procedures: {
    readonly connect: {
      readonly begin: (input: { readonly origin: string }) => Effect.Effect<{ readonly url: string }, unknown>
      readonly disconnect: () => Effect.Effect<unknown, unknown>
    }
  }
}

/** Whether a press of Connect is what this account needs: the line is then
 *  filed under **Needs attention** and draws the button. */
export const connectNeeded = (account: Account): boolean =>
  account.canConnect && !account.retrying && (account.status !== "connected" || account.missing.length > 0)

/** WHAT THE ROW NEEDS, in the Plugins panel's few words, or nothing: a press
 *  of Connect, or a service Google refuses. */
export const rowNeeds = (account: Account, refusals: ReadonlyArray<ServerRefusal>): string | null => {
  if (connectNeeded(account)) return account.status === "absent" ? "Connect" : "Reconnect"
  return refusals.length > 0 ? refusedLabel(refusals) : null
}

/** A permission as a person reads it: Google's address without its common prefix. */
export const permissionWord = (scope: string): string => scope.replace(/^https:\/\/www\.googleapis\.com\/auth\//, "")

/** The address to register with Google: the one a connect used, or this page's own. */
export const redirectFor = (account: Account, origin: string): string =>
  account.redirect !== "" ? account.redirect : `${origin}${REDIRECT_PATH}`

/** A refusal that crossed the wire, recognised by its `_tag`. Anything else is
 *  a defect, said about the page, with the detail in the console. */
export const sentenceOf = (failure: unknown): string => {
  if (typeof failure === "object" && failure !== null && "_tag" in failure && failure._tag === "GoogleRefusal" && "reason" in failure) {
    if (typeof failure.reason === "string" && failure.reason !== "") return failure.reason
  }
  console.warn("olai: a Google call failed in a way this line does not model", failure)
  return "olai could not do that. The detail is in the console."
}

/** A LINE'S BUTTONS: one press at a time, and its refusal said under them.
 *  Neither arm ever rejects: a declared refusal and a defect both end in a
 *  signal. `done` gets what a press that worked answered. */
export const pressing = () => {
  const [refused, setRefused] = createSignal<string | null>(null)
  const [busy, setBusy] = createSignal(false)
  const press = <A,>(call: () => Effect.Effect<A, unknown>, done?: (answered: A) => void): void => {
    if (busy()) return
    setRefused(null)
    setBusy(true)
    Effect.runPromise(Effect.result(call())).then(
      (outcome) => {
        setBusy(false)
        if (Result.isFailure(outcome)) return setRefused(sentenceOf(outcome.failure))
        done?.(outcome.success)
      },
      (thrown: unknown) => {
        setBusy(false)
        setRefused(sentenceOf(thrown))
      },
    )
  }
  return { refused, busy, press }
}

/** GOOGLE REFUSING A SERVICE, one line each, in Google's own words: on the
 *  Google line and in the header line's panel alike. */
export function GoogleRefusals(props: { readonly refusals: Accessor<ReadonlyArray<ServerRefusal>> }) {
  return (
    <For each={props.refusals()}>
      {(refusal) => (
        <p class="text-label leading-relaxed text-alarm" data-testid={TESTID.googleServiceRefused} data-google-service={refusal.service}>
          Google refused {refusal.service} (HTTP {refusal.status}): {refusal.message}
        </p>
      )}
    </For>
  )
}

export function GoogleRow(props: {
  readonly account: Accessor<Account>
  /** What Google refused a service with, in Google's own words. */
  readonly refusals: Accessor<ReadonlyArray<ServerRefusal>>
  readonly client: GoogleClient
}) {
  const { refused, busy, press } = pressing()

  const now = createNow()
  const refreshed = (): string => {
    const at = props.account().refreshedAt
    if (at === null) return "never"
    return agoOf(at, now()) || "an unknown time"
  }

  const said = () => {
    const account = props.account()
    switch (account.status) {
      case "connected": {
        const granted = account.scope.split(/\s+/).filter(Boolean).map(permissionWord).join(", ")
        return `Connected as ${account.address} · token refreshed ${refreshed()} · permissions ${granted}`
          + (account.missing.length > 0
            ? `. Google did not grant the permission ${account.lacking.join(" and ")} needs (${account.missing.map(permissionWord).join(", ")}): press Reconnect and tick it.`
            : "")
          + (account.retrying ? `. ${account.reason ?? "Retrying sign-in…"}` : "")
      }
      case "fault":
        return `${account.reason ?? "Google isn't working."}${account.retrying ? " Retrying…" : ""}`
      case "absent":
        if (account.reason !== null) return account.reason
        return account.canConnect
          ? "No Google account connected. Connecting opens Google in a new tab. The sign-in is kept in olai's state directory, never in your notes."
          : "No Google account connected."
    }
  }

  const button = "rounded-control border border-rule px-2 py-0.5 text-label"
  return (
    <div class="flex flex-col gap-1.5" data-testid={TESTID.googleRow} data-google-row={props.account().status}
      data-google-missing={props.account().missing.join(" ")}>
      <p class="text-label leading-relaxed text-muted">{said()}</p>
      <GoogleRefusals refusals={props.refusals} />
      <Show when={props.account().status === "absent" && props.account().reason === null}>
        <p class="text-label leading-relaxed text-muted" data-testid={TESTID.googleRedirect} data-google-redirect={redirectFor(props.account(), window.location.origin)}>
          Register {redirectFor(props.account(), window.location.origin)} with Google as this client's redirect address.
        </p>
      </Show>
      <div class="flex gap-1.5">
        <Show when={connectNeeded(props.account())}>
          <button type="button" class={button} disabled={busy()} data-testid={TESTID.googleAction} data-google-action="connect"
            onClick={() => press(() => props.client.procedures.connect.begin({ origin: window.location.origin }), (begun) => {
              // A NEW TAB, `noopener` so Google's page cannot reach back into this one.
              window.open(begun.url, "_blank", "noopener,noreferrer")
            })}>
            {props.account().status === "absent" ? "Connect Google" : "Reconnect"}
          </button>
        </Show>
        <Show when={props.account().status !== "absent"}>
          <button type="button" class={`${button} border-alarm/40 text-alarm`} disabled={busy()}
            data-testid={TESTID.googleAction} data-google-action="disconnect"
            onClick={() => press(() => props.client.procedures.connect.disconnect())}>
            Disconnect
          </button>
        </Show>
      </div>
      <Show when={refused()}>{(sentence) => <p class="text-label leading-relaxed text-alarm" data-testid={TESTID.googleRefused}>{sentence()}</p>}</Show>
    </div>
  )
}

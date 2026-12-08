/**
 * THE GOOGLE LINE IN THE HEADER'S HEALTH LIST — whether this serve holds a
 * Google account and whose, and while Google refuses a service, a button that
 * opens those refusals in a panel of its own. A dot, a label, and the whole
 * sentence in the tip; the address rides `data-address` so a scenario asserts
 * which account without matching words.
 */

import { createEffect, createMemo, Show, type Accessor } from "solid-js"

import type { Bar } from "@olai/plugin-api"
import { Tip } from "@olai/web/client/Tip.tsx"
import { LAYER } from "@olai/web/client/layer.ts"
import { TONE } from "olai-plugin-layout/slots"

import { TESTID } from "../testids.ts"
import type { Account, ServerRefusal } from "../wire.ts"
import { GoogleRefusals } from "./Row.tsx"
import { googleSaid } from "./said.ts"

export function GoogleReadout(props: {
  readonly app: Bar
  readonly account: Accessor<Account>
  readonly refusals: Accessor<ReadonlyArray<ServerRefusal>>
}) {
  const said = createMemo(() => googleSaid(props.account(), props.refusals()))
  const detail = () => said().detail
  /** Something here for the person to act on: the line opens it. */
  const open = () => props.refusals().length > 0
  const pill = props.app.pill
  const popover = props.app.popover()
  // NOTHING LEFT TO SHOW, nothing left open: the panel's trigger goes back to
  // plain text, and a panel left open would hang off a button no longer drawn.
  createEffect(open, (now) => {
    if (!now) popover.close()
  })
  const face = () => (
    <>
      <span class={`${pill.DOT} ${TONE[said().tone].dot}`} data-health={said().tone} aria-hidden="true" />
      <span class="min-w-0 truncate">{said().label}</span>
    </>
  )
  const marks = () => ({
    "data-testid": TESTID.google,
    "data-google": props.account().status,
    "data-address": props.account().address ?? undefined,
  })
  return (
    <Show when={props.app.desktop()}>
      <Tip text={detail() ?? ""} layer={LAYER.over} disabled={detail() === undefined}>
        <Show when={open()} fallback={<span class={`${pill.PILL} max-w-[9.5rem] shrink-0 sm:max-w-none`} {...marks()}>{face()}</span>}>
          <button
            type="button"
            ref={popover.setTrigger}
            class={`${pill.PILL} max-w-[9.5rem] shrink-0 cursor-pointer sm:max-w-none`}
            {...marks()}
            aria-expanded={popover.open() ? "true" : "false"}
            aria-haspopup="true"
            onClick={() => popover.toggle()}
          >
            {face()}
          </button>
        </Show>
        <Show when={detail()}>{(told) => <span class="sr-only">{`google: ${told()}`}</span>}</Show>
      </Tip>
      <popover.Panel testid={TESTID.googlePanel} label="Google refused">
        <GoogleRefusals refusals={props.refusals} />
      </popover.Panel>
    </Show>
  )
}

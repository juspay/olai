/**
 * THE GOOGLE LINE IN THE HEADER'S HEALTH LIST — whether this serve holds a
 * Google account, and whose. A dot, a label, and the whole sentence in the tip;
 * the address rides `data-address` so a scenario asserts which account without
 * matching words.
 */

import { createMemo, Show, type Accessor } from "solid-js"

import { Tip } from "@olai/web/client/Tip.tsx"
import { LAYER } from "@olai/web/client/layer.ts"
import { TONE } from "olai-plugin-layout/slots"

import { TESTID } from "../testids.ts"
import type { Account } from "../wire.ts"
import { googleSaid } from "./said.ts"

/** The furniture this face spends of the app's bar, redeclared so this package
 *  does not import layout's. */
export interface GoogleBar {
  readonly desktop: () => boolean
  readonly pill: {
    readonly PILL: string
    readonly DOT: string
  }
}

export function GoogleReadout(props: {
  readonly app: GoogleBar
  readonly account: Accessor<Account>
}) {
  const said = createMemo(() => googleSaid(props.account()))
  const detail = () => said().detail
  const pill = props.app.pill
  return (
    <Show when={props.app.desktop()}>
      <Tip text={detail() ?? ""} layer={LAYER.over} disabled={detail() === undefined}>
        <span
          class={`${pill.PILL} max-w-[9.5rem] shrink-0 sm:max-w-none`}
          data-testid={TESTID.google}
          data-google={props.account().status}
          data-address={props.account().address ?? undefined}
        >
          <span class={`${pill.DOT} ${TONE[said().tone].dot}`} data-health={said().tone} aria-hidden="true" />
          <span class="min-w-0 truncate">{said().label}</span>
        </span>
        <Show when={detail()}>{(told) => <span class="sr-only">{`google: ${told()}`}</span>}</Show>
      </Tip>
    </Show>
  )
}

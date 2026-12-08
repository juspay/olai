/** ONE ITEM'S LINE as every widget draws it: its mark, its label, its quieter
 *  words and its source, all the host's, and the agent's reason under it. How
 *  the line opens its address is the host's `Link`. */
import type { JSX } from "@solidjs/web"
import { Show } from "solid-js"

import type { Item } from "../kit.ts"

/** The host's way to open an item's address: an anchor, a new tab, or text. */
export type LinkComponent = (props: { readonly href: string | undefined; readonly class: string; readonly children: JSX.Element }) => JSX.Element

export function Line(props: { readonly item: Item; readonly why?: string; readonly Link: LinkComponent; readonly class?: string }) {
  return (
    <div class="wk-item" data-line-id={props.item.id} data-source={props.item.source} data-tone={props.item.tone}>
      <div class="wk-body">
        <div class="wk-stack">
          {props.Link({
            get href() { return props.item.href },
            class: `wk-line ${props.class ?? ""}`,
            get children() {
              return <>
                <span class="wk-mark" data-tone={props.item.tone} aria-hidden="true" />
                <span class="wk-label">{props.item.label}</span>
                <span class="wk-detail" data-tone={props.item.tone}>{props.item.detail ?? ""}</span>
                <Show when={props.item.source}>{(source) => <span class="wk-source">{source()}</span>}</Show>
              </>
            },
          })}
          {/* The quiet second line: where the thing lives, in the host's own
              words, under the line rather than squeezed into it. */}
          <Show when={props.item.trail}>{(trail) => <span class="wk-trail">{trail()}</span>}</Show>
        </div>
      </div>
      <Show when={props.why}>{(why) => <p class="wk-why" data-why="">{why()}</p>}</Show>
    </div>
  )
}

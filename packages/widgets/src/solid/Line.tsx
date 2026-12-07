/** ONE ITEM'S LINE as every widget draws it: its mark, its label, its quieter
 *  words and its source, all the host's, and the agent's reason under it. How
 *  the line opens its address is the host's `Link`. */
import { Dynamic, type JSX } from "@solidjs/web"
import { type Accessor, createSignal, Show } from "solid-js"

import type { Item } from "../kit.ts"

/** The host's way to open an item's address: an anchor, a new tab, or text. */
export type LinkComponent = (props: { readonly href: string | undefined; readonly class: string; readonly children: JSX.Element }) => JSX.Element

/** What a row's control is given: the item, and the row's own element — a menu
 *  a host hangs here is opened from the ROW as well (a finger held on it on a
 *  phone), and the row is the kit's element rather than the host's.
 *
 *  A COMPONENT, drawn once per row and fed the item as a reactive prop, which
 *  is not a detail of taste: a control is a thing with a LIFE — an open menu,
 *  a half-typed panel, the listeners it put on the row — and a seat that
 *  called a function with the item would build a new one on every frame the
 *  host's reading republished, taking whatever the person had open down with
 *  it.
 *
 *  A WIDGET THE AGENT COMPOSED NEVER HAS ONE: a line it placed is a line, and
 *  the verbs over a thing belong to the list it came from. */
export type ControlComponent = (props: { readonly item: Item; readonly row: Accessor<HTMLElement | undefined> }) => JSX.Element

export function Line(props: { readonly item: Item; readonly why?: string; readonly Link: LinkComponent; readonly Control?: ControlComponent; readonly class?: string }) {
  const [row, setRow] = createSignal<HTMLElement | undefined>(undefined)
  return (
    <div ref={setRow} class="wk-item" data-line-id={props.item.id} data-source={props.item.source} data-tone={props.item.tone}>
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
        <Show when={props.Control}>
          {(Control) => (
            <span class="wk-control">
              <Dynamic component={Control()} item={props.item} row={row} />
            </span>
          )}
        </Show>
      </div>
      <Show when={props.why}>{(why) => <p class="wk-why" data-why="">{why()}</p>}</Show>
    </div>
  )
}

import type {} from "../slots.ts"
import { For } from "solid-js"
import { pageHeads, pageFeet, pageMargins } from "./faces.ts"

export function PluginPageHead(props: { readonly node: string }) {
  const faces = pageHeads
  return <For each={faces()}>{(one) => {
    const Face = one.face
    return <Face node={props.node} />
  }}</For>
}

export function PluginPageFoot(props: { readonly node: string }) {
  const faces = pageFeet
  return <For each={faces()}>{(one) => {
    const Face = one.face
    return <Face node={props.node} />
  }}</For>
}

export function PluginPageMargin(props: { readonly node: string }) {
  const faces = pageMargins
  return <For each={faces()}>{(one) => {
    const Face = one.face
    return <Face node={props.node} />
  }}</For>
}

/** Whether any margin face has something to draw for the node. */
export const pageMarginHolds = (node: string): boolean =>
  pageMargins().some(one => one.face.holds === undefined || one.face.holds({ node }))

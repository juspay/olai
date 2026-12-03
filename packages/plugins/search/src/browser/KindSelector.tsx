import { createMemo, For } from "solid-js"
import { type Claims } from "@olai/format"
import type { Search } from "../contracts/reading.ts"
import type { Kind, KindPick } from "../contracts/box.ts"

const choicesFor = (claims: Claims): ReadonlyArray<{ readonly value: Kind; readonly label: string }> => {
  const categories = new Set([...claims.byKind.values()].map(claim => claim.holds === "nodes" ? "node" : "file"))
  return [
    { value: undefined, label: "All" },
    ...(categories.has("node") ? [{ value: "node" as const, label: "Rows" }] : []),
    ...(categories.has("file") ? [{ value: "file" as const, label: "Files" }] : []),
  ]
}
export const cycleKind = (claims: Claims, state: KindPick): void => {
  const choices = choicesFor(claims)
  const index = choices.findIndex(choice => choice.value === state.pick())
  state.set(choices[(index + 1) % choices.length]!.value)
}

export function KindSelector(props: { readonly claims: () => Claims; readonly state: KindPick; readonly search: Search }) {
  const choices = createMemo(() => choicesFor(props.claims()))
  const count = (kind: Kind) => {
    if (props.search.answering() === null) return undefined
    const picked = props.state.pick()
    if (picked !== undefined) return picked === kind ? props.search.total() : undefined
    return kind === undefined ? props.search.total() : props.search.totals()?.[kind]
  }
  return <div role="radiogroup" aria-label="Search kind" class="flex gap-1 px-3 py-2">
    <For each={choices().map(choice => choice.value)}>{kind => {
    const choice = () => choices().find(choice => choice.value === kind)!
    return <button type="button" role="radio" aria-checked={props.state.pick() === choice().value ? "true" : "false"}
      aria-label={choice().label} tabindex={-1}
      class={["rounded-control px-3 py-1 text-label",
        { "bg-rule text-ink": props.state.pick() === choice().value,
          "text-muted hover:bg-rule/60": props.state.pick() !== choice().value }]}
      onMouseDown={event => event.preventDefault()} onClick={() => props.state.set(choice().value)}>
      {choice().label}{" "}<span hidden={count(choice().value) === undefined} class="ml-2 tabular-nums text-caption">{count(choice().value)}</span>
    </button>}}</For>
  </div>
}

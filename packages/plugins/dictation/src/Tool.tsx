/**
 * THE MICROPHONE BUTTON, and the line beside it — one per field a host offers
 * (`conversation.typing` in the chat box's row of controls, `outline.typing` at
 * the corner of an outline page).
 *
 * Pressing it never takes the caret out of the field: the press is stopped on
 * its way down, the way the chat box's own row keeps its caret. While
 * listening the button reads as pressed, and the line says the words not yet
 * settled, or "Listening…" before any. The same line carries what stands
 * between a click and listening (a speech pack to download, the maker's
 * servers to allow) and why the browser refused.
 *
 * A host that can put the caret in its field (`hold`, the chat box) has the
 * button drawn all the time. One that cannot (the outline) has it drawn only
 * while a row of that page is open for typing, since a click there could not
 * open one.
 */
import { createMemo, onSettled, Show } from "solid-js"
import type { JSX } from "@solidjs/web"
import { TARGET, TARGET_BOX } from "@olai/ui-primitives/touch.ts"
import type { Target, Voice } from "./contract.ts"
import { askSaid } from "./policy.ts"
import { type Phase, pressed } from "./session.ts"
import { TESTID } from "./testids.ts"

export function Tool(props: { readonly voice: Voice; readonly field: Target; readonly place: "box" | "corner" }) {
  const voice = props.voice
  const field = props.field
  const target: Target = {
    insert: (text) => field.insert(text),
    held: () => field.held(),
    ...(field.hold === undefined ? {} : { hold: () => field.hold?.() }),
  }
  onSettled(() => voice.join(target))
  /** The session, when it is this field's — or the remark left beside it. */
  const mine = createMemo((): Phase<Target> | undefined => {
    const phase = voice.phase()
    if (phase.kind === "idle") return phase.remark?.target === target ? phase : undefined
    return phase.target === target ? phase : undefined
  })
  const shown = () => voice.offered() && (target.hold !== undefined || target.held())
  const on = () => {
    const phase = mine()
    return phase !== undefined && pressed(phase)
  }
  const said = (): string => {
    const phase = mine()
    switch (phase?.kind) {
      case undefined:
      case "checking":
      case "stopping":
        return ""
      case "idle":
        return phase.remark?.said ?? ""
      case "listening":
        return phase.heard === "" ? "Listening…" : phase.heard
      case "asking":
        return askSaid(phase.ask)
      case "installing":
        return "Downloading the speech pack…"
    }
  }
  const asking = () => {
    const phase = mine()
    return phase?.kind === "asking" ? phase.ask : undefined
  }
  const corner = props.place === "corner"

  const Caption = () => (
    <>
      <span
        // The words still being heard are not typed yet, so they are drawn
        // quieter than typed text: muted, like every other line beside a
        // control.
        class={["min-w-0 text-caption text-muted", corner ? "text-right" : ""]}
        data-testid={TESTID.dictateCaption}
        aria-live="polite"
      >
        {said()}
      </span>
      <Show when={asking() === "download"}>
        <Door testid={TESTID.dictateDownload} onClick={() => voice.download(target)}>Download</Door>
      </Show>
      <Show when={asking() === "allow"}>
        <Door testid={TESTID.dictateAllow} onClick={() => voice.allow(target)}>Allow</Door>
      </Show>
    </>
  )
  const Button = () => (
    <button
      type="button"
      class={[
        `flex h-8 w-8 shrink-0 items-center justify-center rounded-control border ${TARGET} ${TARGET_BOX} md:min-h-0 md:min-w-0`,
        on() ? "border-accent bg-accent/10 text-accent" : "border-rule text-muted hover:text-ink",
      ]}
      data-testid={TESTID.dictate}
      aria-label="Dictate"
      aria-pressed={on() ? "true" : "false"}
      onClick={() => voice.toggle(target)}
    >
      <MicGlyph />
    </button>
  )

  return (
    <Show when={shown()}>
      <span
        class={corner
          ? "flex max-w-[min(32rem,calc(100vw-2rem))] items-center gap-2 rounded-surface border border-rule/60 bg-panel p-1 pl-2 shadow-raised"
          : "flex min-w-0 items-center gap-2"}
        data-testid={corner ? TESTID.dictationCorner : TESTID.dictationBox}
        // THE CARET STAYS IN THE FIELD: a press here never moves focus on its
        // way down, so the row being typed in stays open and the chat box keeps
        // its keyboard. The click still lands.
        onMouseDown={(event) => event.preventDefault()}
      >
        {corner ? <><Caption /><Button /></> : <><Button /><Caption /></>}
      </span>
    </Show>
  )
}

function Door(props: { readonly testid: string; readonly onClick: () => void; readonly children: JSX.Element }) {
  return (
    <button
      type="button"
      class={`${TARGET} shrink-0 rounded-full border border-rule px-3 text-label text-ink hover:border-accent [--olai-ring-radius:9999px] md:min-h-0 md:py-0.5`}
      data-testid={props.testid}
      onClick={() => props.onClick()}
    >
      {props.children}
    </button>
  )
}

/** A microphone, at the weight of the chat box's other glyphs. */
const MicGlyph = (): JSX.Element => (
  <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="currentColor">
    <path d="M8 1a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 8 1z" />
    <path d="M3.5 6.75a.75.75 0 0 1 .75.75 3.75 3.75 0 0 0 7.5 0 .75.75 0 0 1 1.5 0 5.25 5.25 0 0 1-4.5 5.2v1.8h2a.75.75 0 0 1 0 1.5h-5.5a.75.75 0 0 1 0-1.5h2v-1.8a5.25 5.25 0 0 1-4.5-5.2.75.75 0 0 1 .75-.75z" />
  </svg>
)

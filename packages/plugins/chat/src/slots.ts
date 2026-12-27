/** Static extension contracts owned by the chat capability. */
import type { Effect } from "effect"
export interface Refusal { readonly reason: string }
import type { Json } from "./json.ts"
import type { JSX } from "@solidjs/web"
import type { Accessor } from "solid-js"
import { slotContract, type SlotDefinition } from "@olai/plugin-api/slots"

declare module "@olai/plugin-api/slots" {
  interface SlotDefinitions {
    "conversation.wake": SlotDefinition<(context: WakeContext) => JSX.Element, "plugin">
    "tool.reply": SlotDefinition<ToolReplyFace, "plugin">
    "delivery.mark": SlotDefinition<() => JSX.Element, "plugin">
    "conversation.typing": SlotDefinition<TypingTool, "plugin">
  }
}

export const slotContracts = {
  "conversation.wake": slotContract<(context: WakeContext) => JSX.Element>("conversation.wake", "plugin",
    "A component handed `{ pick, setPick, waiting, conversation }`, drawn as this plugin's control on a conversation's strip; `pick` and `setPick` read and keep the plugin's own choice for that conversation."),
  "tool.reply": slotContract<ToolReplyFace>("tool.reply", "plugin",
    "A `{ fileOf, story }` for replies to this plugin's own tools in a conversation: `fileOf` is handed the reply and answers the file it is about, and `story` is a component handed `{ reply }` that draws it."),
  "delivery.mark": slotContract<() => JSX.Element>("delivery.mark","plugin",
    "A function called with nothing that draws this plugin's mark beside a message it delivered into a conversation."),
  "conversation.typing": slotContract<TypingTool>("conversation.typing", "plugin",
    "A component handed `{ insert, held, hold }`, drawn in the chat box's row of controls beside the attach button: `insert` types text, or a function of the text before the caret that answers it, at the box's caret; `held` reads whether the box holds the caret; `hold` puts the caret there."),
} as const

/**
 * THE CHAT BOX, as a field another plugin may type into at its caret — a
 * plugin that turns something other than keys into words (dictation) draws
 * its control beside the attach button and types through this. Chat knows
 * nothing about where the words come from.
 */
export interface Typing {
  /** Type at the caret: the text, or a function of the text before the caret
   *  that answers it. It reaches the box the way taking a completion does. */
  readonly insert: (text: string | ((before: string) => string)) => void
  /** Whether the box holds the document's caret, on a page that is shown:
   *  another element on the page, or a frame drawn in it, taking the focus
   *  lets go of it; the window going to the background, a click on empty
   *  space and a modal dialog over the page do not. */
  readonly held: Accessor<boolean>
  /** Put the caret in the box. */
  readonly hold: () => void
}
export type TypingTool = (props: Typing) => JSX.Element

/** The owning plugin draws its reply; chat keeps the frame; the face owns its interactions. */
export interface ToolReplyFace {
  readonly fileOf: (reply: Json) => string | null
  readonly story: (props: { reply: Json }) => JSX.Element | null
}

/** Each plugin owns its pick's meaning and control. Chat owns its persistence. */
export interface WakeContext {
  readonly pick: () => unknown
  readonly setPick: (next: unknown | null) => Effect.Effect<void, Refusal>
  readonly waiting: () => number
  readonly conversation: { readonly agent: string; readonly session: string }
}

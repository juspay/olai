/**
 * THE ONE DICTATION SESSION a tab has, as a declared service: owned by the
 * `voice` component, which holds the browser's recogniser and the state below
 * for its activation, and named in `needs` by the components that draw the
 * button, the Preferences rows and the command. Withdrawal drains those before
 * the owner goes, so nothing is left holding a recogniser that was aborted.
 */
import { serviceTag } from "@olai/plugin-api/contracts"
import type { Accessor } from "solid-js"
import type { Where } from "./policy.ts"
import type { Phase } from "./session.ts"

/** Text typed at a field's caret: the phrase, or a function of the text
 *  already before the caret that answers it. */
export type Insertion = string | ((before: string) => string)

/**
 * ONE FIELD dictation may type into — the shape both hosts hand the button
 * (`olai-plugin-chat/slots`' `conversation.typing`, `olai-plugin-outlines/slots`'
 * `outline.typing`): how to type at its caret, whether it holds the caret, and,
 * where the host can, how to take it.
 */
export interface Target {
  readonly insert: (text: Insertion) => void
  readonly held: Accessor<boolean>
  readonly hold?: () => void
}

export interface Voice {
  /** Whether this browser has speech recognition at all, which is known when
   *  the plugin starts and does not change. */
  readonly recognises: boolean
  /** Whether dictation is offered here: a recogniser exists, and a finger is
   *  not the main pointer. No button is drawn where it is not. */
  readonly offered: Accessor<boolean>
  /** The session as it stands, and whose it is. */
  readonly phase: Accessor<Phase<Target>>
  /** Make this field one dictation may type into, while it is drawn. The
   *  release ends a session that was this field's. */
  readonly join: (target: Target) => () => void
  /** The button: start or stop in this field. With no field, the one that
   *  holds the caret; with none, nothing. */
  readonly toggle: (target?: Target) => void
  /** **Download** and **Allow** beside the button. */
  readonly download: (target: Target) => void
  readonly allow: (target: Target) => void
  /** Where speech is recognised in this browser, for Preferences. Reading it
   *  is not asking: {@link survey} asks. */
  readonly where: Accessor<Where>
  /** Ask the browser where it can recognise speech now. */
  readonly survey: () => void
  /** Whether this browser may send audio to its maker's servers. */
  readonly servers: Accessor<boolean>
  readonly setServers: (allowed: boolean) => void
}

export const voice = serviceTag<Voice>("dictation.voice")

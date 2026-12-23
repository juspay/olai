/**
 * THE STANDING PLUGIN'S SURFACE — what a browser tab reads, and the things it
 * may ask.
 *
 * One cell, `standing`: the agents this computer can start, and every
 * instruction's state in the words its chip says, composed on the server
 * because the times in them are this computer's wall clock. Three procedures,
 * each one press: Turn on, Pause and Run now, each answering a refusal in
 * words or `null`.
 */
import { defineSurface } from "@kolu/surface/define"
import { Schema } from "effect"

export { name } from "./index.ts"

/** How an instruction stands, as its chip and its menu read it. */
export const State = Schema.Literals(["invalid", "unrecorded", "off", "elsewhere", "chat-off", "on", "starting", "running", "waiting"])
export type State = typeof State.Type

/** Where `standing-on` points: nowhere, here, or another computer. */
export const Switched = Schema.Literals(["off", "here", "elsewhere"])
export type Switched = typeof Switched.Type

export const Entry = Schema.Struct({
  id: Schema.String,
  state: State,
  switched: Switched,
  /** The chip's words, whole. */
  said: Schema.String,
})
export type Entry = typeof Entry.Type

export const Standing = Schema.Struct({
  /** The agents this computer can start, best first; empty with chat off. */
  engines: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  instructions: Schema.Array(Entry),
})
export type Standing = typeof Standing.Type

export const NOTHING: Standing = { engines: [], instructions: [] }

export const Refused = Schema.Struct({ refused: Schema.NullOr(Schema.String) })

export const surface = defineSurface({
  cells: {
    standing: { schema: Standing, default: NOTHING, verbs: ["get"] },
  },
  procedures: {
    instruction: {
      /** Turn the row's instruction on, on this computer: open its own chat
       *  on `engine` when it has none. `press` is the one press this call is,
       *  minted by the tab once and sent again when a replaced connection cut
       *  the call: a press already taken is answered with its own answer. */
      turnOn: { input: Schema.Struct({ id: Schema.String, engine: Schema.String, press: Schema.String }), output: Refused },
      /** Switch it off; `press` as for `turnOn`. */
      pause: { input: Schema.Struct({ id: Schema.String, press: Schema.String }), output: Refused },
      /** Run it once as soon as nothing else is running, leaving its cursor
       *  where it is; `press` as for `turnOn`. */
      runNow: { input: Schema.Struct({ id: Schema.String, press: Schema.String }), output: Refused },
    },
  },
})

/** The browser's alone. */
export const faces = {
  browser: {
    standing: "resource",
    "instruction.turnOn": "tool",
    "instruction.pause": "tool",
    "instruction.runNow": "tool",
  },
} as const

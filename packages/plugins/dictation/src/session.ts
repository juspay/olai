/**
 * THE ONE SESSION A TAB HAS, as transitions: what each event makes of it, and
 * what the service must then do. Pure, so every ending and every order of
 * events is a unit test rather than a browser run (`./session.test.ts`).
 *
 * Two facts, kept apart because they move apart:
 *
 * - `phase` is what the person sees: idle, checking where the audio may go,
 *   asking (download, wait, allow), installing, listening, or stopping.
 * - `live` is whether the browser's recogniser is running: true from `start()`
 *   until its `end` event. A recogniser is one instance per activation and
 *   refuses a second `start()` before its `end`, so a session asked for while
 *   the last one is still ending waits for that `end` (`begun: false`) rather
 *   than racing it.
 *
 * The browser ending a session (`end`, any `error`) is never answered with a
 * restart. Starting in one place ends the other in the same step.
 */
import { type Ask, type Availability, plan } from "./policy.ts"
import { refusal } from "./refusals.ts"

export type Phase<T> =
  | { readonly kind: "idle"; readonly remark?: { readonly target: T; readonly said: string } }
  | { readonly kind: "checking"; readonly target: T }
  | { readonly kind: "asking"; readonly target: T; readonly ask: Ask }
  | { readonly kind: "installing"; readonly target: T }
  | { readonly kind: "listening"; readonly target: T; readonly local: boolean; readonly heard: string; readonly begun: boolean }
  | { readonly kind: "stopping"; readonly target: T }

export interface Session<T> {
  readonly phase: Phase<T>
  readonly live: boolean
}

export type Event<T> =
  /** The button, or the key, in this target. */
  | { readonly kind: "press"; readonly target: T }
  /** `available()` answered, or there is none to ask. */
  | { readonly kind: "probed"; readonly target: T; readonly availability: Availability }
  /** **Download** beside the button. */
  | { readonly kind: "download"; readonly target: T }
  /** `install()` answered. */
  | { readonly kind: "installed"; readonly target: T; readonly ok: boolean }
  /** **Allow** beside the button. */
  | { readonly kind: "allow"; readonly target: T }
  /** A `result` event: the phrases it settled, and the words not yet settled. */
  | { readonly kind: "heard"; readonly settled: ReadonlyArray<string>; readonly unsettled: string }
  /** An `error` event, or `start()` refusing. */
  | { readonly kind: "failed"; readonly code: string }
  /** The `end` event. */
  | { readonly kind: "ended" }
  /** This target's field no longer holds the caret. */
  | { readonly kind: "lost"; readonly target: T }
  /** This target went away. */
  | { readonly kind: "left"; readonly target: T }

export type Effect<T> =
  | { readonly kind: "probe"; readonly target: T }
  | { readonly kind: "hold"; readonly target: T }
  | { readonly kind: "start"; readonly local: boolean }
  | { readonly kind: "stop" }
  | { readonly kind: "abort" }
  | { readonly kind: "install"; readonly target: T }
  | { readonly kind: "allow" }
  | { readonly kind: "type"; readonly target: T; readonly phrase: string }

export interface Step<T> {
  readonly session: Session<T>
  readonly effects: ReadonlyArray<Effect<T>>
}

/** What the reducer reads besides the session: whether the maker's servers
 *  are allowed, and the language a refusal names. */
export interface Context {
  readonly servers: boolean
  readonly language: string
}

export const IDLE: Session<never> = { phase: { kind: "idle" }, live: false }

const targetOf = <T>(phase: Phase<T>): T | undefined => phase.kind === "idle" ? undefined : phase.target

/** Is the recogniser listening on behalf of this phase, with its results ours? */
const hearing = <T>(phase: Phase<T>): boolean =>
  (phase.kind === "listening" && phase.begun) || phase.kind === "stopping"

/** End whatever is running now, ahead of something else: the recogniser's
 *  results stop being anybody's at once. */
const ending = <T>(session: Session<T>): ReadonlyArray<Effect<T>> =>
  hearing(session.phase) ? [{ kind: "abort" }] : []

/** Start listening on this target, now or once the last run has ended. */
const listen = <T>(session: Session<T>, target: T, local: boolean, extra: ReadonlyArray<Effect<T>> = []): Step<T> =>
  session.live
    ? { session: { live: true, phase: { kind: "listening", target, local, heard: "", begun: false } }, effects: extra }
    : {
      session: { live: true, phase: { kind: "listening", target, local, heard: "", begun: true } },
      effects: [...extra, { kind: "start", local }],
    }

const idle = <T>(session: Session<T>, remark?: { target: T; said: string }): Session<T> =>
  ({ live: session.live, phase: remark === undefined ? { kind: "idle" } : { kind: "idle", remark } })

export const step = <T>(session: Session<T>, event: Event<T>, context: Context): Step<T> => {
  const { phase } = session
  const mine = (target: T): boolean => targetOf(phase) === target
  const same = { session, effects: [] }
  switch (event.kind) {
    case "press": {
      if (mine(event.target)) {
        switch (phase.kind) {
          case "checking":
          case "asking":
          case "installing":
            return { session: idle(session), effects: [] }
          case "listening":
            return phase.begun
              ? { session: { live: session.live, phase: { kind: "stopping", target: event.target } }, effects: [{ kind: "stop" }] }
              : { session: idle(session), effects: [] }
          case "stopping":
            break
        }
      }
      return {
        session: { live: session.live, phase: { kind: "checking", target: event.target } },
        effects: [...ending(session), { kind: "hold", target: event.target }, { kind: "probe", target: event.target }],
      }
    }
    case "probed": {
      if (phase.kind !== "checking" || !mine(event.target)) return same
      const next = plan(event.availability, context.servers)
      return next.kind === "start"
        ? listen(session, event.target, next.local)
        : { session: { live: session.live, phase: { kind: "asking", target: event.target, ask: next.ask } }, effects: [] }
    }
    case "download":
      return phase.kind === "asking" && phase.ask === "download" && mine(event.target)
        ? { session: { live: session.live, phase: { kind: "installing", target: event.target } }, effects: [{ kind: "install", target: event.target }] }
        : same
    case "installed":
      if (phase.kind !== "installing" || !mine(event.target)) return same
      return event.ok
        ? listen(session, event.target, true)
        : { session: idle(session, { target: event.target, said: refusal("install-failed", context.language)! }), effects: [] }
    case "allow":
      return phase.kind === "asking" && phase.ask === "allow" && mine(event.target)
        ? listen(session, event.target, false, [{ kind: "allow" }])
        : same
    case "heard": {
      if (!hearing(phase)) return same
      const target = targetOf(phase)!
      const typed = event.settled.filter((phrase) => phrase.trim() !== "")
        .map((phrase): Effect<T> => ({ kind: "type", target, phrase }))
      const next: Phase<T> = phase.kind === "listening" ? { ...phase, heard: event.unsettled } : phase
      return { session: { live: session.live, phase: next }, effects: typed }
    }
    case "failed": {
      if (!hearing(phase)) return same
      const said = refusal(event.code, context.language)
      return { session: idle(session, said === null ? undefined : { target: targetOf(phase)!, said }), effects: [] }
    }
    case "ended": {
      const ended: Session<T> = { live: false, phase }
      if (phase.kind === "listening" && !phase.begun) return listen(ended, phase.target, phase.local)
      if (hearing(phase)) return { session: idle(ended), effects: [] }
      return { session: ended, effects: [] }
    }
    case "lost":
      return mine(event.target) ? { session: idle(session), effects: ending(session) } : same
    case "left":
      if (mine(event.target)) return { session: idle(session), effects: ending(session) }
      return phase.kind === "idle" && phase.remark?.target === event.target ? { session: idle(session), effects: [] } : same
  }
}

/** Does this phase read as the button pressed? Listening, and the moment
 *  between the click and listening while the browser is asked. */
export const pressed = <T>(phase: Phase<T>): boolean => phase.kind === "checking" || phase.kind === "listening"

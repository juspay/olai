/**
 * The session's owner: the state as signals, the recogniser's events turned
 * into the transitions `./session.ts` spells, and the effects those ask for.
 *
 * Made inside the `voice` component's Solid root (`./browser.tsx`), which is
 * acquired and released with that activation; the recogniser instance is
 * acquired just before it, so the root's cleanup detaches the handlers before
 * the instance is aborted.
 */
import { createEffect, createMemo, createRoot, createSignal, getOwner, onCleanup, runWithOwner, untrack } from "solid-js"
import type { Preference } from "@olai/web/client/preference.ts"
import type { Target, Voice } from "./contract.ts"
import { joined } from "./phrase.ts"
import { type Availability, whereOf } from "./policy.ts"
import { heardOf, type Recogniser, type Seam } from "./recogniser.ts"
import { type Effect, type Event, IDLE, type Session, step } from "./session.ts"

/** The platform's own answer to "is the primary pointer a finger": the media
 *  query the chat box's camera doors are drawn by. */
const COARSE = "(pointer: coarse)"

const ANSWERS: Record<string, true> = { available: true, downloadable: true, downloading: true, unavailable: true }

export const createVoice = (made: {
  readonly seam: Seam | undefined
  readonly recogniser: Recogniser | undefined
  readonly servers: Preference<boolean>
  readonly language: string
}): Voice => {
  const { seam, recogniser, servers, language } = made
  const query = window.matchMedia(COARSE)
  const [finger, setFinger] = createSignal(query.matches)
  const followFinger = () => setFinger(query.matches)
  query.addEventListener("change", followFinger)
  onCleanup(() => query.removeEventListener("change", followFinger))

  const [phase, setPhase] = createSignal<Session<Target>["phase"]>(IDLE.phase)
  const [availability, setAvailability] = createSignal<Availability | undefined>(undefined)
  const targets = new Set<Target>()
  // The session as it stands NOW: a signal's write is read back only after the
  // flush, and a second event in the same task must step from the first's
  // answer.
  let session: Session<Target> = IDLE
  let alive = true
  onCleanup(() => { alive = false })
  const queued: Array<Event<Target>> = []
  let stepping = false

  // AFTER THE ROOT IS GONE an event is nobody's: a release that arrives then
  // (a field's cleanup running after this activation's) only frees, and
  // nothing reaches the recogniser, which its own release has aborted.
  const dispatch = (event: Event<Target>): void => {
    if (!alive) return
    queued.push(event)
    if (stepping) return
    stepping = true
    try {
      for (let next = queued.shift(); next !== undefined; next = queued.shift()) {
        const answer = step(session, next, { servers: untrack(servers.value), language })
        session = answer.session
        setPhase(() => session.phase)
        for (const effect of answer.effects) run(effect)
      }
    } finally {
      stepping = false
    }
  }

  const asked = { langs: [language], processLocally: true }
  const answered = (answer: string): Availability => Object.hasOwn(ANSWERS, answer) ? answer as Availability : "unavailable"
  const ask = (then: (availability: Availability) => void): void => {
    if (seam === undefined) return
    if (seam.available === undefined) {
      setAvailability("absent")
      then("absent")
      return
    }
    seam.available(asked).then(
      (answer) => { if (alive) { setAvailability(answered(answer)); then(answered(answer)) } },
      () => { if (alive) { setAvailability("unavailable"); then("unavailable") } },
    )
  }

  const run = (effect: Effect<Target>): void => {
    switch (effect.kind) {
      case "probe":
        ask((availability) => dispatch({ kind: "probed", target: effect.target, availability }))
        return
      case "hold":
        effect.target.hold?.()
        return
      case "start": {
        if (recogniser === undefined) return
        recogniser.lang = language
        recogniser.continuous = true
        recogniser.interimResults = true
        // Only a recogniser that can work on the device has the switch; on
        // one that cannot, leaving it alone is what "without" means.
        if (seam?.available !== undefined) recogniser.processLocally = effect.local
        try {
          recogniser.start()
        } catch (error) {
          dispatch({ kind: "failed", code: error instanceof Error ? error.name : String(error) })
          dispatch({ kind: "ended" })
        }
        return
      }
      case "stop":
        recogniser?.stop()
        return
      case "abort":
        recogniser?.abort()
        return
      case "install":
        seam?.install?.(asked).then(
          (ok) => {
            if (!alive) return
            if (ok) setAvailability("available")
            dispatch({ kind: "installed", target: effect.target, ok })
          },
          () => { if (alive) dispatch({ kind: "installed", target: effect.target, ok: false }) },
        )
        return
      case "allow":
        servers.set(true)
        return
      case "type": {
        const { phrase } = effect
        effect.target.insert((before) => joined(before, phrase))
        return
      }
    }
  }

  if (recogniser !== undefined) {
    recogniser.onresult = (event) => dispatch({ kind: "heard", ...heardOf(event) })
    recogniser.onerror = (event) => dispatch({ kind: "failed", code: event.error })
    recogniser.onend = () => dispatch({ kind: "ended" })
    onCleanup(() => {
      recogniser.onresult = null
      recogniser.onerror = null
      recogniser.onend = null
    })
  }

  const owner = getOwner()
  const offered = createMemo(() => seam !== undefined && !finger())
  const heldTarget = (): Target | undefined => {
    const own = session.phase.kind === "idle" ? undefined : session.phase.target
    if (own !== undefined && own.held()) return own
    for (const target of targets) if (target.held()) return target
    return undefined
  }

  return {
    recognises: seam !== undefined,
    offered,
    phase,
    join: (target) => {
      targets.add(target)
      // THE FIELD LETTING GO OF THE CARET ends its session — the chat box
      // losing focus to something else, an outline page closing its last row.
      // Watched for as long as the field is joined, under this activation's
      // root, and answered only if the session is that field's.
      const stop = runWithOwner(owner, () => createRoot((dispose) => {
        createEffect(() => target.held(), (held) => {
          if (!held) dispatch({ kind: "lost", target })
        })
        return dispose
      }))
      return () => {
        stop()
        targets.delete(target)
        dispatch({ kind: "left", target })
      }
    },
    toggle: (target) => {
      if (!offered()) return
      const chosen = target ?? heldTarget()
      if (chosen !== undefined) dispatch({ kind: "press", target: chosen })
    },
    download: (target) => dispatch({ kind: "download", target }),
    allow: (target) => dispatch({ kind: "allow", target }),
    where: createMemo(() => whereOf({ recogniser: seam !== undefined, finger: finger(), availability: availability(), servers: servers.value() })),
    survey: () => { if (offered()) ask(() => {}) },
    servers: servers.value,
    setServers: (allowed) => servers.set(allowed),
  }
}

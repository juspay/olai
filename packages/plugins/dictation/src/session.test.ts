import { expect, test } from "bun:test"
import { type Context, type Effect, type Event, IDLE, type Session, step } from "./session.ts"

type T = "chat" | "row"
const local: Context = { servers: false, language: "en-GB" }

/** Every event in turn from idle; the session it leaves and every effect asked. */
const run = (events: ReadonlyArray<Event<T>>, context: Context = local, from: Session<T> = IDLE) => {
  let session = from
  const effects: Array<Effect<T>> = []
  for (const event of events) {
    const next = step(session, event, context)
    session = next.session
    effects.push(...next.effects)
  }
  return { session, effects }
}

const listeningIn = (target: T): ReadonlyArray<Event<T>> => [
  { kind: "press", target },
  { kind: "probed", target, availability: "available" },
]

test("a press asks where the audio may go, then listens on the device", () => {
  const { session, effects } = run(listeningIn("chat"))
  expect(session).toEqual({ live: true, phase: { kind: "listening", target: "chat", local: true, heard: "", begun: true } })
  expect(effects).toEqual([
    { kind: "hold", target: "chat" },
    { kind: "probe", target: "chat" },
    { kind: "start", local: true },
  ])
})

test("unsettled words are shown, and only settled phrases are typed, in order", () => {
  const { session, effects } = run([
    ...listeningIn("row"),
    { kind: "heard", settled: [], unsettled: "buy oat" },
    { kind: "heard", settled: ["buy oat milk", "and bread"], unsettled: "then" },
  ])
  expect(session.phase).toMatchObject({ kind: "listening", heard: "then" })
  expect(effects.filter((effect) => effect.kind === "type")).toEqual([
    { kind: "type", target: "row", phrase: "buy oat milk" },
    { kind: "type", target: "row", phrase: "and bread" },
  ])
})

test("the button again stops, and a phrase settled while stopping still lands", () => {
  const { session, effects } = run([
    ...listeningIn("chat"),
    { kind: "press", target: "chat" },
    { kind: "heard", settled: ["last words"], unsettled: "" },
    { kind: "ended" },
  ])
  expect(session).toEqual(IDLE)
  expect(effects.slice(3)).toEqual([{ kind: "stop" }, { kind: "type", target: "chat", phrase: "last words" }])
})

test("the browser ending a session is never answered with a restart", () => {
  const { session, effects } = run([...listeningIn("chat"), { kind: "ended" }, { kind: "heard", settled: ["late"], unsettled: "" }])
  expect(session).toEqual(IDLE)
  expect(effects.filter((effect) => effect.kind === "start" || effect.kind === "type")).toEqual([{ kind: "start", local: true }])
})

test("starting in one place ends the other in the same step, and waits for its end", () => {
  const { session, effects } = run([...listeningIn("chat"), { kind: "press", target: "row" }])
  expect(effects.slice(3)).toEqual([{ kind: "abort" }, { kind: "hold", target: "row" }, { kind: "probe", target: "row" }])
  // The old run's results stop being anybody's at once.
  const asked = run([{ kind: "probed", target: "row", availability: "available" }, { kind: "heard", settled: ["stale"], unsettled: "" }], local, session)
  expect(asked.session.phase).toMatchObject({ kind: "listening", target: "row", begun: false })
  expect(asked.effects).toEqual([])
  const ended = run([{ kind: "ended" }], local, asked.session)
  expect(ended.session).toEqual({ live: true, phase: { kind: "listening", target: "row", local: true, heard: "", begun: true } })
  expect(ended.effects).toEqual([{ kind: "start", local: true }])
})

test("a refusal says why beside that field, and the next start clears it", () => {
  const refused = run([...listeningIn("chat"), { kind: "failed", code: "not-allowed" }, { kind: "ended" }])
  expect(refused.session.live).toBe(false)
  expect(refused.session.phase).toMatchObject({ kind: "idle", remark: { target: "chat" } })
  const again = run([{ kind: "press", target: "chat" }], local, refused.session)
  expect(again.session.phase).toEqual({ kind: "checking", target: "chat" })
})

test("silence and an abort end quietly", () => {
  for (const code of ["no-speech", "aborted"]) {
    expect(run([...listeningIn("row"), { kind: "failed", code }]).session.phase).toEqual({ kind: "idle" })
  }
})

test("the field letting go of the caret, or going away, ends its session and nothing else's", () => {
  expect(run([...listeningIn("chat"), { kind: "lost", target: "row" }]).session.phase).toMatchObject({ kind: "listening" })
  const lost = run([...listeningIn("chat"), { kind: "lost", target: "chat" }])
  expect(lost.session.phase).toEqual({ kind: "idle" })
  expect(lost.effects.at(-1)).toEqual({ kind: "abort" })
  const left = run([...listeningIn("row"), { kind: "left", target: "row" }])
  expect(left.effects.at(-1)).toEqual({ kind: "abort" })
  const remarked = run([...listeningIn("row"), { kind: "failed", code: "network" }, { kind: "left", target: "row" }])
  expect(remarked.session.phase).toEqual({ kind: "idle" })
})

test("a speech pack is downloaded once, on Download, and then it listens", () => {
  const asked = run([{ kind: "press", target: "chat" }, { kind: "probed", target: "chat", availability: "downloadable" }])
  expect(asked.session.phase).toEqual({ kind: "asking", target: "chat", ask: "download" })
  const done = run([
    { kind: "download", target: "chat" },
    { kind: "download", target: "chat" },
    { kind: "installed", target: "chat", ok: true },
  ], local, asked.session)
  expect(done.effects).toEqual([{ kind: "install", target: "chat" }, { kind: "start", local: true }])
  const failed = run([{ kind: "download", target: "chat" }, { kind: "installed", target: "chat", ok: false }], local, asked.session)
  expect(failed.session.phase).toMatchObject({ kind: "idle", remark: { said: "The browser couldn't download its speech pack." } })
})

test("a pack still downloading is said, and starts nothing", () => {
  const { session, effects } = run([{ kind: "press", target: "row" }, { kind: "probed", target: "row", availability: "downloading" }])
  expect(session.phase).toEqual({ kind: "asking", target: "row", ask: "downloading" })
  expect(effects.some((effect) => effect.kind === "start" || effect.kind === "install")).toBe(false)
})

test("no on-device way starts nothing until Allow, which remembers it and starts on the servers", () => {
  const asked = run([{ kind: "press", target: "chat" }, { kind: "probed", target: "chat", availability: "absent" }])
  expect(asked.session.phase).toEqual({ kind: "asking", target: "chat", ask: "allow" })
  expect(asked.effects.some((effect) => effect.kind === "start")).toBe(false)
  expect(run([{ kind: "allow", target: "chat" }], local, asked.session).effects).toEqual([{ kind: "allow" }, { kind: "start", local: false }])
  const allowed = run([{ kind: "press", target: "chat" }, { kind: "probed", target: "chat", availability: "unavailable" }], { ...local, servers: true })
  expect(allowed.effects.at(-1)).toEqual({ kind: "start", local: false })
})

test("a press while asking puts the question away, and a late answer is nobody's", () => {
  const { session } = run([
    { kind: "press", target: "chat" },
    { kind: "press", target: "chat" },
    { kind: "probed", target: "chat", availability: "available" },
  ])
  expect(session).toEqual(IDLE)
})

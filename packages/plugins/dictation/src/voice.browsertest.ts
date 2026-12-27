import { afterEach, beforeEach, expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import type { Preference } from "@olai/web/client/preference.ts"
import type { Target } from "./contract.ts"
import type { Recogniser, Seam } from "./recogniser.ts"
import { createVoice } from "./voice.ts"

/** What the service asked of the recogniser, in order. */
let calls: Array<string> = []
let finger = false
const before = Object.getOwnPropertyDescriptor(globalThis, "window")

beforeEach(() => {
  calls = []
  finger = false
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { matchMedia: () => ({ matches: finger, addEventListener: () => {}, removeEventListener: () => {} }) },
  })
})
afterEach(() => {
  if (before === undefined) Reflect.deleteProperty(globalThis, "window")
  else Object.defineProperty(globalThis, "window", before)
})

const recogniser = (): Recogniser => ({
  lang: "", continuous: false, interimResults: false, onresult: null, onerror: null, onend: null,
  start() { calls.push(`start ${String(this.processLocally)}`) },
  stop() { calls.push("stop") },
  abort() { calls.push("abort") },
})

const servers = (): Preference<boolean> => {
  const [value, set] = createSignal(false)
  return { value, set: (next) => { set(next) }, stored: value, follow: () => () => {} }
}

/** A service over a recogniser whose `available()` answers at once. */
const made = (given: Seam | null = {
  create: recogniser,
  available: (asked) => { calls.push(`available ${asked.langs.join()} ${String(asked.processLocally)}`); return Promise.resolve("available") },
}) => createRoot((dispose) => {
  const seam = given ?? undefined
  const instance = seam?.create()
  return { dispose, instance, voice: createVoice({ seam, recogniser: instance, servers: servers(), language: "en-GB" }) }
})

const field = () => {
  const [held, setHeld] = createSignal(true)
  const typed: Array<string> = []
  const target: Target = { insert: (text) => typed.push(typeof text === "string" ? text : text("")), held }
  return { target, setHeld, typed }
}

/** Let a promise's answer and the flush after it land. */
const settled = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

test("a field letting go of the caret ends its session, and nobody else's", async () => {
  const { voice, dispose } = made()
  const chat = field()
  const row = field()
  const leaveChat = voice.join(chat.target)
  const leaveRow = voice.join(row.target)
  flush()
  voice.toggle(chat.target)
  await settled()
  expect(calls).toEqual(["available en-GB true", "start true"])
  row.setHeld(false)
  flush()
  expect(voice.phase().kind).toBe("listening")
  chat.setHeld(false)
  flush()
  expect(voice.phase().kind).toBe("idle")
  expect(calls.at(-1)).toBe("abort")
  leaveChat()
  leaveRow()
  dispose()
})

test("a field going away ends its session", async () => {
  const { voice, dispose } = made()
  const chat = field()
  const leave = voice.join(chat.target)
  flush()
  voice.toggle(chat.target)
  await settled()
  leave()
  flush()
  expect(voice.phase().kind).toBe("idle")
  expect(calls).toEqual(["available en-GB true", "start true", "abort"])
  dispose()
})

test("the key starts in the field holding the caret, and does nothing with none", async () => {
  const { voice, dispose } = made()
  const chat = field()
  const row = field()
  chat.setHeld(false)
  row.setHeld(false)
  const leaves = [voice.join(chat.target), voice.join(row.target)]
  flush()
  voice.toggle()
  await settled()
  expect(calls).toEqual([])
  row.setHeld(true)
  flush()
  voice.toggle()
  await settled()
  expect(voice.phase()).toMatchObject({ kind: "listening", target: row.target })
  voice.toggle()
  flush()
  expect(voice.phase()).toMatchObject({ kind: "stopping", target: row.target })
  expect(calls.at(-1)).toBe("stop")
  for (const leave of leaves) leave()
  dispose()
})

test("a finger as the main pointer, or no recogniser, offers nothing and asks nothing", async () => {
  finger = true
  const phone = made()
  expect(phone.voice.offered()).toBe(false)
  expect(phone.voice.where()).toEqual({ kind: "nowhere", why: "finger" })
  phone.voice.survey()
  const chat = field()
  const leave = phone.voice.join(chat.target)
  phone.voice.toggle(chat.target)
  await settled()
  expect(calls).toEqual([])
  leave()
  phone.dispose()
  finger = false
  const bare = made(null)
  expect(bare.voice.offered()).toBe(false)
  expect(bare.voice.where()).toEqual({ kind: "nowhere", why: "no-recogniser" })
  bare.dispose()
})

test("a settled phrase is typed with its space, through the field", async () => {
  const { voice, instance, dispose } = made()
  const chat = field()
  const leave = voice.join(chat.target)
  flush()
  voice.toggle(chat.target)
  await settled()
  instance!.onresult?.({ resultIndex: 0, results: { length: 1, 0: { isFinal: true, length: 1, 0: { transcript: " hello " } } } })
  expect(chat.typed).toEqual(["hello"])
  leave()
  dispose()
})

test("a release after the voice root is gone only frees: nothing reaches the recogniser", async () => {
  const { voice, dispose } = made()
  const chat = field()
  const leave = voice.join(chat.target)
  flush()
  voice.toggle(chat.target)
  await settled()
  expect(calls).toEqual(["available en-GB true", "start true"])
  dispose()
  leave()
  flush()
  expect(calls).toEqual(["available en-GB true", "start true"])
})

/** A recogniser that has a speech pack to download, whose `install()` answers
 *  as told. */
const packed = (install: () => Promise<boolean>): Seam => ({
  create: recogniser,
  available: () => Promise.resolve("downloadable"),
  install: (asked) => { calls.push(`install ${asked.langs.join()} ${String(asked.processLocally)}`); return install() },
})

for (const [said, install] of [
  ["answering false", () => Promise.resolve(false)],
  ["refusing", () => Promise.reject(new Error("no pack"))],
] as const) {
  test(`a speech pack whose install() is ${said} starts nothing and says so`, async () => {
    const { voice, dispose } = made(packed(install))
    const chat = field()
    const leave = voice.join(chat.target)
    flush()
    voice.toggle(chat.target)
    await settled()
    expect(voice.phase()).toMatchObject({ kind: "asking", ask: "download" })
    voice.download(chat.target)
    await settled()
    expect(calls).toEqual(["install en-GB true"])
    expect(voice.phase()).toMatchObject({ kind: "idle", remark: { target: chat.target, said: "The browser couldn't download its speech pack." } })
    leave()
    dispose()
  })
}

test("start() throwing is a refusal said beside the field, and the next click can start", async () => {
  let refuse = true
  const seam: Seam = {
    create: () => ({
      ...recogniser(),
      start() {
        calls.push("start")
        if (refuse) throw new DOMException("not now", "NotAllowedError")
      },
    }),
    available: () => Promise.resolve("available"),
  }
  const { voice, dispose } = made(seam)
  const chat = field()
  const leave = voice.join(chat.target)
  flush()
  voice.toggle(chat.target)
  await settled()
  expect(voice.phase()).toMatchObject({ kind: "idle", remark: { target: chat.target, said: 'Dictation stopped: the browser said "NotAllowedError".' } })
  refuse = false
  voice.toggle(chat.target)
  await settled()
  expect(voice.phase()).toMatchObject({ kind: "listening", target: chat.target, begun: true })
  expect(calls).toEqual(["start", "start"])
  leave()
  dispose()
})

test("available() refusing, with the maker's servers off, asks before starting anything", async () => {
  const seam: Seam = {
    create: recogniser,
    available: () => { calls.push("available"); return Promise.reject(new Error("no answer")) },
  }
  const { voice, dispose } = made(seam)
  const chat = field()
  const leave = voice.join(chat.target)
  flush()
  voice.toggle(chat.target)
  await settled()
  expect(voice.phase()).toMatchObject({ kind: "asking", target: chat.target, ask: "allow" })
  expect(calls).toEqual(["available"])
  leave()
  dispose()
})

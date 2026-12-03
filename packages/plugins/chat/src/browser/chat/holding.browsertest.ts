/**
 * WHAT THE WHOLE GESTURE SAYS (`./holding.ts`'s `createHolding`).
 *
 * The other half of the drop — how a mixed one is SORTED before anything is
 * sent — is a value in and a value out, with no Solid in it, and is
 * `./holding.test.ts`'s. This is the half that was a BUG: a refusal drawn as it
 * arrived was rubbed out by the next picture's upload, so a file dropped into
 * the panel could disappear with nothing on screen about it. The gate's reasons
 * and the server's are collected together and said once.
 *
 * Under the browser condition, because that is a write followed by a read:
 * `take` writes what is pending, what is sending and how far each upload has
 * got, and every claim below reads one of them back. On a server-resolved Solid
 * none of those writes is visible and the effect `createHolding` keeps never
 * runs, so each case would pass having watched the empty value it started from
 * (`justfile`'s `test` leg).
 *
 * `take` needs a conversation to attach to, and the three members it uses are
 * the three in {@link conversation}: where the session is (so chips can be
 * dropped when it changes), what an upload answered, and the panel's one
 * refusal line. The rest of `Chat` is the transcript and the verbs a composer
 * clicks, and no part of this is their business — hence the cast rather than a
 * stub with a dozen members nothing calls.
 *
 * It also needs an OWNER, because `createHolding` keeps an effect: `createRoot`
 * is what a component would have given it. The drops themselves happen OUTSIDE
 * that root, which is where a drop comes from.
 */

import { UsageFailure } from "@olai/format"
import { expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"

import { createHolding, createHoldingMemory } from "./holding.ts"
import type { UploadProgress } from "./attach.ts"
import type { Chat, Uploaded } from "./state.ts"

const file = (name: string, type: string) => new File([new Uint8Array(3)], name, { type })

/** A file that CLAIMS a size rather than allocating one. The gate reads
 *  `File.size` and nothing else, so a test that really made 51 MB would be
 *  spending memory to say a number. */
const oversized = (name: string): File => {
  const claiming = file(name, "image/png")
  Object.defineProperty(claiming, "size", { value: 51 * 1024 * 1024 })
  return claiming
}

const conversation = (answering: (file: File, progress?: UploadProgress) => Uploaded | Promise<Uploaded>) => {
  const said: Array<ReadonlyArray<string>> = []
  const chat = {
    state: () => ({ session: { id: "one" }, uploadScope: "one" }),
    ui: { holding: createHoldingMemory() },
    attach: (file: File, progress?: UploadProgress) => Promise.resolve(answering(file, progress)),
    refuse: (reasons: ReadonlyArray<string>) => said.push(reasons),
  } as unknown as Chat
  return { chat, said }
}

const stored = (name: string): Uploaded => ({
  _tag: "stored",
  stored: { path: `/tmp/olai-chat-x/${name}`, name },
})

const refused = (reason: string): Uploaded => ({
  _tag: "refused",
  failure: new UsageFailure({ reason }),
})

test("a refusal from the SERVER survives the picture that uploads after it", async () => {
  // The bug this is here for: the panel used to draw each answer as it came,
  // so the third file's upload rubbed out the second file's reason and a drop
  // of three ended with two chips and nothing said about the third.
  const { chat, said } = conversation((file) =>
    file.name === "two.png" ? refused(`the server will not take ${file.name}`) : stored(file.name)
  )
  const { holding, dispose } = createRoot((stop) => ({ holding: createHolding(chat), dispose: stop }))

  await holding.take([
    file("one.png", "image/png"),
    file("two.png", "image/png"),
    file("three.png", "image/png"),
  ])
  flush()

  expect(holding.pending().map((attachment) => attachment.name)).toEqual([
    "one.png",
    "three.png",
  ])
  // The LAST thing said is what is on screen when the gesture ends, and it
  // still names the file that did not make it.
  expect(said.at(-1)).toEqual(["the server will not take two.png"])
  // ... and the first thing it said was nothing at all: one gesture's answer
  // does not begin with the last one's still up.
  expect(said[0]).toEqual([])
  dispose()
})

test("two files refused for two different reasons are both named, in one answer", async () => {
  // Same sentence twice is easy to get right by accident. These two come from
  // different arms of the gate — a kind and a size — so a `take` that kept
  // only one of them, or only one KIND of them, says so here.
  const { chat, said } = conversation((file) => stored(file.name))
  const { holding, dispose } = createRoot((stop) => ({ holding: createHolding(chat), dispose: stop }))

  await holding.take([
    file("archive.zip", "application/zip"),
    oversized("huge.png"),
    file("shot.png", "image/png"),
  ])
  flush()

  // The picture between them is not held hostage by either.
  expect(holding.pending().map((attachment) => attachment.name)).toEqual(["shot.png"])
  const answer = said.at(-1) ?? []
  expect(answer.length).toBe(2)
  expect(answer[0]).toContain("archive.zip")
  expect(answer[1]).toContain("huge.png")
  // Two reasons, not one repeated: the second is about SIZE and the first is
  // not, which is the difference a single joined sentence would hide.
  expect(answer[0]).not.toEqual(answer[1] ?? "")
  dispose()
})

test("overlapping uploads keep separate progress, survive remounting, and clear on refusal", async () => {
  const uploads: Array<{ progress: UploadProgress; finish: (answer: Uploaded) => void }> = []
  const { chat } = conversation((_file, progress) => new Promise(resolve => {
    uploads.push({ progress: progress!, finish: resolve })
  }))
  const { holding, reopened, dispose } = createRoot(stop => ({
    holding: createHolding(chat),
    reopened: createHolding(chat),
    dispose: stop,
  }))
  try {
    // Same name, different gestures: neither can replace the other's counter.
    const first = holding.take([new File([new Uint8Array(3)], "clip.mp4")])
    const second = holding.take([new File([new Uint8Array(9)], "clip.mp4")])
    flush()
    expect(holding.sending()).toBe(2)
    expect(holding.progress()).toBe(0)
    uploads[0]!.progress(3)
    flush()
    expect(reopened.progress()).toBe(25)
    uploads[1]!.progress(3)
    flush()
    expect(reopened.progress()).toBe(50)
    uploads[0]!.finish(stored("clip.mp4"))
    await first
    flush()
    expect(reopened.sending()).toBe(1)
    expect(reopened.progress()).toBe(33)
    uploads[1]!.finish(refused("connection lost"))
    await second
    flush()
    expect(reopened.sending()).toBe(0)
    expect(reopened.progress()).toBe(0)
  } finally {
    dispose()
  }
})

/**
 * THE FAILURE SLOT THE WHOLE TAB SHARES, and the one rule a shared slot has:
 * an older batch may not take back what a newer one said.
 *
 * The defect it is written against is the audit's 4.13
 * (`https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/reactivity-after-the-flip.md`). Batches overlap by
 * construction — `askAll` clears the gather BEFORE its call goes, so the ids
 * wanted while one question is in flight leave on the next — and they come back
 * in any order. The slot was last-to-SETTLE-wins, so a slow refusal of an older
 * batch landing after a newer batch succeeded put a sentence back on screen
 * about a socket that had just answered, and left it there: nothing else clears
 * the slot, and for a settled transcript there is no next question to move it.
 * The reverse costs as much — an older success clearing a newer failure is a
 * conversation whose spans quietly never mark, which is the silent failure
 * the error rule forbids.
 *
 * ## Why it is a `.browsertest.ts`
 *
 * `./settled.browsertest.ts` argues this in full and it holds here word for
 * word: `bun test` resolves SolidJS's SERVER build, where an EFFECT never runs
 * at all — and the asking in `./declared.ts` IS an effect, so every case below
 * would pass under it having sent nothing. The second command of the same
 * `just test` leg names this path.
 *
 * ## The wire, mocked — the one thing this suite does that its neighbours do not
 *
 * The batcher reads its outline-owned client and generic connection health.
 * Supply a scoped fake through the owner's normal holder; only connection
 * health is mocked, so importing this bench never opens a real websocket.
 */

import { afterAll, expect, mock, test } from "bun:test"
import { Effect } from "effect"
import { createRoot, flush } from "solid-js"
import { holdClient, type Client } from "../client.ts"

/** A call the fake wire has taken and not yet answered. */
interface Outstanding {
  readonly ids: ReadonlyArray<string>
  readonly ok: (named: { named: ReadonlyArray<{ asked: string; id: string; title: string }> }) => void
  readonly no: (cause: unknown) => void
}

const calls: Array<Outstanding> = []

const fake = {
    procedures: {
      nodes: {
        named: (request: { readonly ids: ReadonlyArray<string> }) =>
          // The raw cause through, as `./settled.browsertest.ts`'s fake server
          // does and for its reason: what reaches the slot is the sentence a
          // reader would see (`./run.ts`'s `asFailure`).
          Effect.tryPromise({
            try: () =>
              new Promise<{ named: ReadonlyArray<{ asked: string; id: string; title: string }> }>(
                (ok, no) => {
                  calls.push({ ids: request.ids, ok, no })
                },
              ),
            catch: (cause) => cause,
          }),
      },
    },
} as unknown as Client
const releaseClient = holdClient(() => fake)
afterAll(releaseClient)
mock.module("@olai/web/client/wire.ts", () => ({
  connectionReachable: () => true,
  connectionEpoch: () => 1,
}))

const { createDeclared, declaringFailure, createDeclarations, holdDeclarations } = await import("./declared.ts")
// The slot is OWNED by the root and HELD from outside it: a hold is a write,
// and a write inside a root body is not allowed.
const declarations = createRoot(dispose => ({ dispose, made: createDeclarations() }))
const releaseDeclarations = holdDeclarations(declarations.made)
afterAll(() => { declarations.dispose(); releaseDeclarations() })

/** Past the gather (`GATHER_MS` is a zero timeout, which is "after this task")
 *  and past the continuation an answered call resolves on. Real timers, because
 *  the gather is a real one. */
const tick = () => new Promise((go) => setTimeout(go, 10))

/**
 * One message asking about one id, and the call that carries it.
 *
 * A ROOT PER MESSAGE, disposed at the end, because that is what a message is:
 * `createDeclared` holds an effect, and an effect outside an owner is a leak
 * the next test would inherit.
 */
const messages: Array<() => void> = []
afterAll(() => { for (const dispose of messages) dispose() })
const asking = async (id: string): Promise<Outstanding> => {
  const before = calls.length
  // The message is OWNED by its root and ASKED from outside it: `want` is a
  // write. The flush is the frame the marking pass's ids land on.
  const reader = createRoot(dispose => { messages.push(dispose); return createDeclared() })
  reader.want([id])
  flush()
  await tick()
  const call = calls[before]
  if (call === undefined) throw new Error(`nothing asked about ${id}`)
  return call
}

test("an older batch's refusal does not take back a newer batch's clear", async () => {
  // TWO BATCHES, and the gather is what makes them two: the first question has
  // already left by the time the second message wants anything, so its ids
  // cannot join it (`./declared.ts`'s `askAll`).
  const first = await asking("herbs")
  const second = await asking("mint")
  expect(first).not.toBe(second)

  // The NEWER one answers, and the slot says there is nothing wrong.
  second.ok({ named: [{ asked: "mint", id: "mint", title: "Mint" }] })
  await tick()
  expect(declaringFailure()).toBeNull()

  // ...and then the OLDER one, which left first and is still in flight, is
  // refused. It is one sentence out of date about a socket that answered a
  // moment ago, and nothing would ever clear it.
  first.no(new Error("the wire went"))
  await tick()
  expect(declaringFailure()).toBeNull()
})

test("...and an older batch's success does not clear a newer batch's refusal", async () => {
  // The same rule the other way up, which is the half that hides a real
  // failure: a conversation whose spans never mark, saying nothing about it.
  const first = await asking("compost")
  const second = await asking("slugs")

  second.no(new Error("the wire went"))
  await tick()
  expect(declaringFailure()).toContain("the wire went")

  first.ok({ named: [{ asked: "compost", id: "compost", title: "Compost" }] })
  await tick()
  expect(declaringFailure()).toContain("the wire went")
})

test("the newest batch is still what the slot says", async () => {
  // The rule is an ORDER, not a latch: a refusal from the newest question is
  // the sentence on screen, and the next question clearing it is what takes it
  // away. Without this, "an older batch may not speak" would be indoor
  // plumbing for "the slot never moves again".
  const first = await asking("frames")
  first.no(new Error("the wire went"))
  await tick()
  expect(declaringFailure()).toContain("the wire went")

  const second = await asking("glazing")
  second.ok({ named: [] })
  await tick()
  expect(declaringFailure()).toBeNull()
})


test("a declaration retains titles without replacing resolved identities or missing states", async () => {
  let dispose!: () => void
  const reader = createRoot(stop => { dispose = stop; return createDeclared() })
  try {
    const before = calls.length
    reader.want(["placement", "missing"])
    expect(reader.told("placement")).toBeUndefined()
    expect(reader.title("placement")).toBeNull()
    await tick()
    calls[before]!.ok({ named: [{ asked: "placement", id: "target", title: "The node title" }] })
    await tick()
    expect(reader.named("placement")).toBe("target")
    expect(reader.told("placement")).toBe("target")
    expect(reader.title("placement")).toBe("The node title")
    expect(reader.told("missing")).toBeNull()
    expect(reader.title("missing")).toBeNull()
    reader.want(["placement"])
    await tick()
    expect(calls.length).toBe(before + 1)
  } finally { dispose() }
})


test("an owner withdrawn while its slot holds a refusal goes without writing it", async () => {
  // The refusal is this owner's own state and goes with it: the teardown only
  // drops the gather, and writes nothing the development build would report
  // (the preload fails the test on any diagnostic).
  const before = calls.length
  const owner = createRoot(dispose => {
    const declarations = createDeclarations()
    return { dispose, declarations, reader: declarations.create() }
  })
  owner.reader.want(["refused-then-withdrawn"])
  flush()
  await tick()
  calls[before]!.no(new Error("the wire went"))
  await tick()
  expect(owner.declarations.failure()).toContain("the wire went")
  owner.reader.want(["gathering-when-withdrawn"])
  flush()
  owner.dispose()
  flush()
  await tick()
  expect(calls.length).toBe(before + 1)
})

test("withdrawing the declaration owner cancels its gathered wire work", async () => {
  const before = calls.length
  const owner = createRoot(dispose => {
    const declarations = createDeclarations()
    return { dispose, declarations, reader: declarations.create() }
  })
  // Asked, landed — so the gather IS open — and then the owner goes.
  owner.reader.want(["withdrawn-before-send"])
  flush()
  owner.dispose()
  await tick()
  expect(calls.length).toBe(before)
  expect(owner.declarations.failure()).toBe(null)
})

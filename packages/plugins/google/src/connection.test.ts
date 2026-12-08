/**
 * WHAT BELONGS TO ONE CONNECTION, against the fake Google over a real socket:
 * labels read, a thread read, an attachment saved and a question waiting, then
 * the connection changes. What each test holds is the questions, the saved
 * directory, and the fake's call counts.
 */

import { existsSync, readdirSync } from "node:fs"

import { afterEach, expect, test } from "bun:test"
import { Effect } from "effect"

import { reply, asked, refusal, type Session, toolCaller } from "./google.testlib.ts"
import { forgetOnChange, makeHeld } from "./connection.ts"
import { NOT_SEEN } from "./mail/attachment.ts"
import { mail } from "./mail/index.ts"
import { MODIFY } from "./mail/tools.ts"
import { SAID } from "./questions.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([mail], opened)

test("a changed connection forgets labels, seen attachments, saved files and questions, and says so once", async () => {
  const held = makeHeld()
  const { one, call } = await caller({ scopes: [MODIFY], held })
  const pending: Array<Promise<void>> = []
  let said = 0
  const seen = forgetOnChange({
    initial: "2026-08-12T07:00:00.000Z",
    held,
    questions: one.google,
    saved: one.saved,
    forgotten: Effect.sync(() => { said++ }),
    run: (work) => {
      pending.push(Effect.runPromise(work))
    },
  })
  reply(await call("mail_label", { thread: "t-quote", add: ["waiting"] }))
  reply(await call("mail_thread", { thread: "t-quote" }))
  const saved = reply(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))
  expect(asked(await call("mail_trash", { thread: "t-delivery" }))).toBe(SAID.asked)
  expect(one.google.current()).toHaveLength(1)
  expect(existsSync(saved["path"] as string)).toBe(true)

  // A refresh keeps the connection: nothing is forgotten.
  seen("2026-08-12T07:00:00.000Z")
  expect(one.google.current()).toHaveLength(1)
  expect(said).toBe(0)

  // Disconnect: no question, no saved file, the directory itself kept for the next.
  seen(undefined)
  await Promise.all(pending)
  expect(one.google.current()).toEqual([])
  expect(readdirSync(one.saved.root)).toEqual([])
  expect(said).toBe(1)

  // A second account: the labels are read again, and the old attachment was never seen here.
  seen("2026-08-13T09:00:00.000Z")
  reply(await call("mail_label", { thread: "t-quote", add: ["kitchen"] }))
  expect(one.fake.calls()["list_labels"]).toBe(2)
  expect(refusal(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))).toBe(NOT_SEEN)
})

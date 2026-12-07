/**
 * DRIVE'S AND DOCS' TOOLS, as an agent calls them, against the fake Google's
 * invented Drive over a real socket. What each test holds is the reply, the
 * saved file, or the fake's call counts.
 */

import { existsSync, readFileSync } from "node:fs"

import { afterEach, expect, test } from "bun:test"
import { Duration, Effect, Fiber } from "effect"
import { TestClock } from "effect/testing"

import { CABINETS, DOCUMENT, ineligible, PLAN_PDF } from "../appliance/testlib/fake-drive.ts"
import { storyOf } from "../browser/story.ts"
import { CALENDAR_LIST, EVENTS, holding, refusal, reply, type Session, toolCaller, until } from "../google.testlib.ts"
import { CONCURRENT_CALLS, notGranted, SAID } from "../questions.ts"
import { permissionsOf, servicesFor } from "../services.ts"
import { DOWNLOAD } from "../post.ts"
import { drive } from "./index.ts"
import { cut, DRIVE_READ, READ_LIMIT, READ_NOTICE } from "./tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([drive], opened)
const asDrive = { scopes: [DRIVE_READ] }

const titles = (outcome: Parameters<typeof reply>[0]): ReadonlyArray<string> =>
  (reply(outcome) as { files: ReadonlyArray<{ title: string }> }).files.map((file) => file.title)

test("Drive's tools are the six, all reads", async () => {
  const { tools } = await caller(asDrive)
  expect(tools.map((each) => each.name)).toEqual(["drive_search", "drive_recent", "drive_read", "drive_download", "drive_file", "docs_read"])
  expect(tools.filter((each) => each.kind === "surface" && each.mutates)).toEqual([])
})

test("a search passes Google's query as written, and a file Google will not hand an agent is left out of every list", async () => {
  const { one, call } = await caller(asDrive)
  const found = await call("drive_search", { query: "title contains 'worktop'" })
  expect(titles(found)).toEqual(["worktop.jpg"])
  expect(storyOf(reply(found))).toEqual({ kind: "drive_search", text: "1 file" })
  expect(titles(await call("drive_search", { query: "fullText contains 'north wall'" }))).toEqual(["kitchen plan"])
  expect(titles(await call("drive_recent", { max: 3 }))).toEqual(["cabinets.md", "kitchen plan", "worktop.jpg"])
  expect(one.fake.calls()).toEqual({ search_files: 2, list_recent_files: 1 })
})

test("reading a file answers its text, capped at 256 KiB on a character boundary with the notice", async () => {
  const { one, call } = await caller(asDrive)
  const read = reply(await call("drive_read", { file: "f-cabinets" }))
  expect((read as { fileContent: string }).fileContent).toBe(CABINETS)
  expect(storyOf(read)).toEqual({ kind: "drive_read", text: "cabinets.md" })
  const long = "é".repeat(READ_LIMIT)
  one.fake.drive.add({ id: "f-long", title: "long.txt", mimeType: "text/plain", modifiedTime: "2026-08-12T10:00:00Z", bytes: new Uint8Array(), text: long })
  const capped = reply(await call("drive_read", { file: "f-long" }))
  const kept = (capped as { fileContent: string }).fileContent
  expect(kept).toBe("é".repeat(READ_LIMIT / 2) + READ_NOTICE)
  expect(capped["content"]).toBeUndefined()
  expect(cut("short")).toBe("short")
})

test("a file Google will not hand an agent is refused in Google's words, by every one-file tool", async () => {
  const { call } = await caller(asDrive)
  for (const [tool, args] of [
    ["drive_read", { file: "f-contract" }],
    ["drive_file", { file: "f-contract" }],
    ["drive_download", { file: "f-contract" }],
    ["docs_read", { document: "f-contract" }],
  ] as const) {
    expect(refusal(await call(tool, args)), tool).toBe(ineligible("f-contract"))
  }
})

test("a download is saved under the plugin's directory with its own bytes, and stopping removes it", async () => {
  const { one, call } = await caller(asDrive)
  const saved = reply(await call("drive_download", { file: "f-plan", as: "application/pdf", filename: "plan.pdf" }))
  expect(saved).toMatchObject({ filename: "plan.pdf", mimeType: "application/pdf", bytes: PLAN_PDF.length, google: "drive_download" })
  const path = saved["path"] as string
  expect(path.startsWith(one.saved.root)).toBe(true)
  expect(path).toMatch(/\/drive\/[0-9a-f]{16}-plan\.pdf$/)
  expect(new Uint8Array(readFileSync(path))).toEqual(PLAN_PDF)
  expect(storyOf(saved)).toEqual({ kind: "drive_download", text: `plan.pdf · ${PLAN_PDF.length} bytes` })
  const photo = reply(await call("drive_download", { file: "f-photo" }))
  expect(photo).toMatchObject({ filename: "worktop.jpg", mimeType: "image/jpeg", bytes: 6 })
  expect(one.fake.calls()).toEqual({ get_file_metadata: 2, download_file_content: 2 })
  await one.stop()
  expect(existsSync(one.saved.root)).toBe(false)
})

test("a file over 50 MB is refused from its details, and nothing is downloaded or written", async () => {
  const { one, call } = await caller(asDrive)
  expect(refusal(await call("drive_download", { file: "f-survey" }))).toBe("This file is over 50 MB, so olai did not download it.")
  expect(one.fake.calls()).toEqual({ get_file_metadata: 1 })
  expect(existsSync(`${one.saved.root}/drive`)).toBe(false)
})

test("one file's details, and a Google document read through Docs' own server", async () => {
  const { one, call } = await caller(asDrive)
  const details = reply(await call("drive_file", { file: "f-plan" }))
  expect(details).toMatchObject({ title: "kitchen plan", mimeType: DOCUMENT })
  const document = reply(await call("docs_read", { document: "f-plan" }))
  expect(document).toMatchObject({ content: { title: "kitchen plan", body: [{ paragraph: "Cabinets along the north wall; the worktop over them." }] } })
  expect(storyOf(document)).toEqual({ kind: "docs_read", text: "read" })
  expect(one.fake.calls()).toEqual({ get_file_metadata: 1, read_doc: 1 })
})

test("a document over 256 KiB answers its text alone, cut with the notice", async () => {
  const { one, call } = await caller(asDrive)
  one.fake.drive.add({ id: "f-huge", title: "huge", mimeType: DOCUMENT, modifiedTime: "2026-08-12T10:00:00Z", bytes: new Uint8Array(), document: { body: "x".repeat(READ_LIMIT) } })
  const document = reply(await call("docs_read", { document: "f-huge" }))
  const content = document as { truncated: boolean; text: string }
  expect(content.truncated).toBe(true)
  expect(content.text.endsWith(READ_NOTICE)).toBe(true)
  expect(Buffer.byteLength(content.text, "utf8")).toBe(READ_LIMIT + Buffer.byteLength(READ_NOTICE, "utf8"))
  expect(storyOf(document)).toEqual({ kind: "docs_read", text: "cut at 256 KiB" })
})

test("without Drive's permission every tool refuses naming Drive, with no call; arguments outside the subset are refused", async () => {
  const { one, call } = await caller({ scopes: [EVENTS, CALENDAR_LIST] })
  expect(refusal(await call("drive_search", { query: "cabinets" }))).toBe(notGranted("Drive"))
  expect(refusal(await call("docs_read", { document: "f-plan" }))).toBe(notGranted("Drive"))
  expect(refusal(await call("drive_search", { query: " " }))).toContain("query")
  expect(refusal(await call("drive_recent", { max: 51 }))).toContain("max")
  expect(one.fake.calls()).toEqual({})
})

test("Drive switched off has no tools and its permission is not asked for", () => {
  const off = servicesFor({ calendar: true, mail: true, drive: false })
  expect(off.map((service) => service.word)).toEqual(["calendar", "mail"])
  expect(permissionsOf(off).map((one) => one.scope)).not.toContain(DRIVE_READ)
  expect(permissionsOf(servicesFor({ calendar: false, mail: false, drive: true }))).toEqual([{ service: "Drive", scope: DRIVE_READ }])
})

test("a file Google takes a minute to send is saved; ones never sent are refused at five minutes and give their places back", async () => {
  const slow = holding((request) => request.body.includes("download_file_content"))
  const { calling } = await caller({ ...asDrive, post: () => slow.post })
  const download = calling("drive_download", { file: "f-plan", as: "application/pdf", filename: "plan.pdf" })
  const outcome = await Effect.runPromise(Effect.gen(function*() {
    const first = yield* Effect.forkChild(download)
    yield* until(() => slow.held() === 1)
    yield* TestClock.adjust(Duration.toMillis(Duration.minutes(1)))
    slow.release(1)
    const saved = yield* Fiber.join(first)
    const stuck = yield* Effect.forEach(Array.from({ length: CONCURRENT_CALLS }), () => Effect.forkChild(download))
    yield* until(() => slow.held() === 1 + CONCURRENT_CALLS)
    // A fifth call waits for a place while the four downloads hold them.
    const search = yield* Effect.forkChild(calling("drive_search", { query: "title contains 'cabinets'" }))
    yield* TestClock.adjust(Duration.toMillis(DOWNLOAD) - 1)
    yield* until(() => true)
    const early = [...slow.aborted]
    expect(search.pollUnsafe()).toBeUndefined()
    yield* TestClock.adjust(1)
    return { saved, early, refused: yield* Effect.forEach(stuck, Fiber.join), search: yield* Fiber.join(search) }
  }).pipe(Effect.provide(TestClock.layer())))
  expect(new Uint8Array(readFileSync(reply(outcome.saved)["path"] as string))).toEqual(PLAN_PDF)
  expect(outcome.early).toEqual([])
  expect(outcome.refused.map(refusal)).toEqual(Array.from({ length: CONCURRENT_CALLS }, () => SAID.slow))
  expect(slow.aborted.sort()).toEqual([2, 3, 4, 5])
  expect(titles(outcome.search)).toContain("cabinets.md")
})

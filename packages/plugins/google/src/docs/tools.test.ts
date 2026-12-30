/**
 * DOCS' TOOLS, as an agent calls them, against the fake Google's invented
 * documents over a real socket. What each test holds is the reply, the fake's
 * documents, or the fake's call counts.
 */

import { afterEach, expect, test } from "bun:test"

import { DOCUMENT, ineligible } from "../appliance/testlib/fake-drive.ts"
import { storyOf } from "../browser/story.ts"
import { CALENDAR_LIST, EVENTS, refusal, reply, type Session, toolCaller } from "../google.testlib.ts"
import { notGranted } from "../calls.ts"
import { DRIVE_READ } from "../drive/tools.ts"
import { permissionsOf, servicesFor } from "../services.ts"
import { READ_LIMIT, READ_NOTICE } from "../service.ts"
import { docs } from "./index.ts"
import { DOCUMENTS } from "./tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([docs], opened)
const asDocs = { scopes: [DOCUMENTS] }

test("Docs' tools are its own, and reading is not a change", async () => {
  const { tools } = await caller(asDocs)
  expect(tools.map((each) => each.name)).toEqual(["docs_read"])
  expect(tools.filter((each) => each.kind === "surface" && each.mutates)).toEqual([])
})

test("a Google document is read through Docs' own server", async () => {
  const { one, call } = await caller(asDocs)
  const document = reply(await call("docs_read", { document: "f-plan" }))
  expect(document).toMatchObject({ content: { title: "kitchen plan" } })
  expect(storyOf(document)).toEqual({ kind: "docs_read", text: "read" })
  expect(one.fake.calls()).toEqual({ read_doc: 1 })
})

test("a document over 256 KiB answers its text alone, cut with the notice", async () => {
  const { call, one } = await caller(asDocs)
  one.fake.drive.add({ id: "f-huge", title: "huge", mimeType: DOCUMENT, modifiedTime: "2026-08-12T10:00:00Z", bytes: new Uint8Array(), document: { paragraphs: ["x".repeat(READ_LIMIT)] } })
  const document = reply(await call("docs_read", { document: "f-huge" }))
  const content = document as { truncated: boolean; text: string }
  expect(content.truncated).toBe(true)
  expect(content.text.endsWith(READ_NOTICE)).toBe(true)
  expect(Buffer.byteLength(content.text, "utf8")).toBe(READ_LIMIT + Buffer.byteLength(READ_NOTICE, "utf8"))
  expect(storyOf(document)).toEqual({ kind: "docs_read", text: "cut at 256 KiB" })
})

test("a document Google will not hand an agent is refused in Google's words", async () => {
  const { call } = await caller(asDocs)
  expect(refusal(await call("docs_read", { document: "f-contract" }))).toBe(ineligible("f-contract"))
})

test("a read answers through Drive's own permission too; with neither, it refuses naming Docs, with no call", async () => {
  const drive = await caller({ scopes: [DRIVE_READ] })
  expect(reply(await drive.call("docs_read", { document: "f-plan" }))).toMatchObject({ content: { title: "kitchen plan" } })
  const { one, call } = await caller({ scopes: [EVENTS, CALENDAR_LIST] })
  expect(refusal(await call("docs_read", { document: "f-plan" }))).toBe(notGranted("Docs"))
  expect(one.fake.calls()).toEqual({})
})

test("Docs switched off has no tools and its permission is not asked for, and Drive stays", () => {
  const off = servicesFor({ calendar: false, mail: false, drive: true, docs: false })
  expect(off.map((service) => service.word)).toEqual(["drive"])
  expect(permissionsOf(off).map((one) => one.scope)).not.toContain(DOCUMENTS)
  expect(permissionsOf(servicesFor({ calendar: false, mail: false, drive: false, docs: true }))).toEqual([{ service: "Docs", scope: DOCUMENTS }])
})

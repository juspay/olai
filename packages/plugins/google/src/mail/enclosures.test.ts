/**
 * THE FILES A DRAFT CARRIES, through `readEnclosures` as a draft reads them:
 * every refusal a call's attachment list can earn, the name each file
 * arrives under, its content type, and the 25 MB ceiling. Files are real, in a
 * directory of this test's own; the big ones are sparse.
 */

import { mkdirSync, mkdtempSync, rmSync, symlinkSync, truncateSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, expect, test } from "bun:test"
import { Effect, Result } from "effect"

import { type EnclosureArgs, readEnclosures } from "./enclosures.ts"

const root = mkdtempSync(join(tmpdir(), "olai-google-enclosures-"))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const MB = 1024 * 1024

/** A file under this test's directory, with `contents` or `size` bytes of nothing. */
const file = (name: string, contents: string | { readonly size: number } = "hello"): string => {
  const path = join(root, name)
  if (typeof contents === "string") writeFileSync(path, contents)
  else {
    writeFileSync(path, "")
    truncateSync(path, contents.size)
  }
  return path
}

const read = (list: ReadonlyArray<EnclosureArgs>) => Effect.runPromise(Effect.result(readEnclosures(list)))

/** The refusal's sentence, or `it was read`. */
const refusal = async (list: ReadonlyArray<EnclosureArgs>): Promise<string> => {
  const outcome = await read(list)
  return Result.isFailure(outcome) ? outcome.failure.reason : "it was read"
}

/** What each file arrives as, or the test fails naming the refusal. */
const arrived = async (list: ReadonlyArray<EnclosureArgs>) => {
  const outcome = await read(list)
  if (Result.isFailure(outcome)) throw new Error(`refused: ${outcome.failure.reason}`)
  return outcome.success
}

test("every refusal an attachment list can earn, each in its own sentence", async () => {
  const pdf = file("invoice.pdf")
  const many = Array.from({ length: 11 }, (_, i) => ({ path: file(`a${i}.txt`) }))
  expect(await refusal(many)).toBe("mail drafts carry at most 10 attachments")
  expect(await refusal([{ path: join(root, "in\nvoice.pdf") }])).toBe("mail attachment paths cannot contain CR, LF or control characters")
  expect(await refusal([{ path: "invoice.pdf" }])).toBe("mail attachments need an absolute path: invoice.pdf")
  expect(await refusal([{ path: "~/invoice.pdf" }])).toBe("mail attachments need an absolute path: ~/invoice.pdf")
  expect(await refusal([{ path: "  " }])).toBe("mail attachments need an absolute path:   ")
  expect(await refusal([{ path: pdf, filename: "in\r\nvoice.pdf" }])).toBe("mail attachment filenames cannot contain CR, LF or control characters")
  expect(await refusal([{ path: "/" }])).toBe("this attachment has no filename to arrive under: /")
  expect(await refusal([{ path: pdf, filename: "  " }])).toBe(`this attachment has no filename to arrive under: ${pdf}`)
  expect(await refusal([{ path: pdf, filename: ".." }])).toBe(`this attachment has no filename to arrive under: ${pdf}`)
  expect(await refusal([{ path: pdf, type: "application" }])).toBe('malformed mail attachment content type: "application"')
  expect(await refusal([{ path: pdf, type: "application/pdf; name=x.pdf" }])).toBe('malformed mail attachment content type: "application/pdf; name=x.pdf"')
  mkdirSync(join(root, "elsewhere"))
  const twin = file("elsewhere/invoice.pdf")
  expect(await refusal([{ path: pdf }, { path: twin }])).toBe("two mail attachments would arrive as invoice.pdf; give one of them its own filename")
  expect(await refusal([{ path: join(root, "nowhere.pdf") }])).toBe(`there is no file to attach at ${join(root, "nowhere.pdf")}`)
  expect(await refusal([{ path: root, filename: "notes.zip" }])).toBe(`${root} is not a file, so it cannot be attached`)
})

test("a file over 25 MB, and files over 25 MB together, are refused; exactly 25 MB is carried", async () => {
  const over = file("over.bin", { size: 25 * MB + 1 })
  expect(await refusal([{ path: over }])).toBe("over.bin is over 25 MB, which is more than Gmail takes")
  const full = file("full.bin", { size: 25 * MB })
  const one = file("one.bin", { size: 1 })
  expect(await refusal([{ path: full }, { path: one }])).toBe("these attachments come to more than 25 MB together, which is more than Gmail takes")
  const carried = await arrived([{ path: full }])
  expect(carried.map((each) => each.data.length)).toEqual([25 * MB])
})

test("at most ten files, and none at all, are carried", async () => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ path: file(`ten${i}.txt`, `file ${i}`) }))
  const carried = await arrived(ten)
  expect(carried.map((each) => each.data.toString())).toEqual(Array.from({ length: 10 }, (_, i) => `file ${i}`))
  expect(await arrived([])).toEqual([])
})

test("a file arrives under its own name, or the caller's without any directory, Unicode kept, at most 120 characters", async () => {
  const report = file("Q3 invoice.pdf", "%PDF-1.4 invoice")
  const carried = await arrived([
    { path: report },
    { path: file("x.bin"), filename: "../../etc/passwd" },
    { path: file("y.bin"), filename: `${"é".repeat(200)}.txt` },
    { path: file("z.bin"), filename: "Café ☕.txt" },
    { path: file("w.bin"), filename: "  spaced.txt  " },
  ])
  expect(carried.map((each) => each.filename)).toEqual(["Q3 invoice.pdf", "passwd", "é".repeat(120), "Café ☕.txt", "spaced.txt"])
  expect(carried[0]!.data.toString()).toBe("%PDF-1.4 invoice")
})

test("a link is read through to its file, under the link's own name", async () => {
  const target = file("target.pdf", "%PDF-1.4 target")
  const link = join(root, "link.pdf")
  symlinkSync(target, link)
  expect(await arrived([{ path: link }])).toEqual([{ filename: "link.pdf", type: "application/pdf", data: Buffer.from("%PDF-1.4 target") }])
})

test("a content type is the caller's, else the name's extension, else the file's, else application/octet-stream", async () => {
  const carried = await arrived([
    { path: file("a.pdf") },
    { path: file("b.PNG") },
    { path: file("c.jpeg") },
    { path: file("d.docx") },
    { path: file("e.bin") },
    { path: file("f.pdf"), type: "application/x-invoice" },
    { path: file("g.bin"), filename: "g.csv" },
    { path: file("h.txt"), filename: "h" },
    { path: file("i.md") },
    { path: file("j.mov") },
  ])
  expect(carried.map((each) => each.type)).toEqual([
    "application/pdf",
    "image/png",
    "image/jpeg",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "application/x-invoice",
    "text/csv",
    "text/plain",
    "text/markdown",
    "video/quicktime",
  ])
})

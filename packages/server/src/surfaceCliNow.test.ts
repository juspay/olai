/**
 * `olai surface now read` — the Now page's one verb, as argv.
 *
 * The VALUE it prints is the running server's: this command opens no
 * directory, holds no dashboard and composes nothing, it POSTs one
 * `now_read` to `/mcp` and prints what comes back. So what can be pinned
 * here, with nothing serving, is the shape of the command — that the row is a
 * subcommand, that its verb takes nothing of its own, that it is a READ and
 * prints the answer rather than a write's one line, and that with no server
 * there is no answer at all. The printed value itself is the scenario's, over a
 * recorded update: `now/e2e/features/reading_now_from_a_terminal.feature`.
 *
 * WHICH VERBS PRINT A VALUE is wider than this row, so the last test boots a
 * server and asks one verb of each kind: a surface verb that says it changes
 * nothing prints its JSON answer, and a write still prints its one line.
 */

import { run } from "@kolu/child"
import { expect, test } from "bun:test"
import * as path from "node:path"

import { startWeb } from "./child.testlib.ts"
import { served } from "./serve.testlib.ts"

const MAIN = path.join(import.meta.dirname, "main.ts")

const olai = async (argv: ReadonlyArray<string>): Promise<{ readonly out: string; readonly err: string; readonly code: number }> => {
  const result = await run(process.execPath, [MAIN, ...argv], {
    env: process.env,
    maxBuffer: 32 * 1024 * 1024,
    timeout: 10_000,
  })
  return { out: result.out, err: result.err, code: result.code ?? (result.ok ? 0 : 1) }
}

test("the Now page is a row, with `read` as its whole table", async () => {
  const page = await olai(["surface", "--help"])
  expect(page.code).toBe(0)
  expect(page.out).toContain("The Now page")
  expect(page.out).toContain("now")
  const row = await olai(["surface", "now", "--help"])
  expect(row.out).toContain("read")
  // The widget tools are the updating agent's, handed to one conversation while
  // a run is open. They are not a terminal's verbs, and this row does not
  // offer them.
  for (const kind of ["headline", "focus", "timeline", "tally"]) expect(row.out).not.toContain(kind)
}, 30_000)

test("`read` takes nothing of its own, and still takes the endpoint's flags", async () => {
  const { out, code } = await olai(["surface", "now", "read", "--help"])
  expect(code).toBe(0)
  expect(out).toContain("--url")
  // No token, no run, no day: a reader asks for the page as it stands, and
  // there is nothing to narrow.
  expect(out).not.toContain("--run")
  expect(out).not.toContain("--day")
}, 30_000)

test("nothing serving is exit 3, and this side invents no reading", async () => {
  // THE WHOLE POINT: the value belongs to the server that holds the page. With
  // nothing at the address, stdout is empty rather than a reading with no
  // dashboard in it, which a bar would have drawn as if it were true.
  const nowhere = "http://127.0.0.1:1"
  const { out, err, code } = await olai(["surface", "now", "read", "--url", nowhere])
  expect(code).toBe(3)
  expect(err).toContain(nowhere)
  expect(err).toContain("no surface at")
  expect(out.trim()).toBe("")
}, 30_000)

test("naming no server is a usage error", async () => {
  const { code } = await olai(["surface", "now", "read"])
  expect(code).toBe(2)
}, 30_000)

test("the word the plugin had is no subcommand", async () => {
  const { code } = await olai(["surface", "dashboard", "read", "--url", "http://127.0.0.1:1"])
  expect(code).toBe(2)
}, 30_000)

test("a verb that changes nothing prints its JSON answer, and a write prints its one line", async () => {
  const server = startWeb({ root: served() })
  try {
    const url = await server.address()
    // A surface verb outside Now that says it changes nothing: its answer is a
    // value, and the value is what a caller gets.
    const read = await olai(["surface", "vault-plugins", "inspect", "--url", url])
    expect(read.code).toBe(0)
    expect(typeof JSON.parse(read.out)).toBe("object")
    // ...and a verb that does change something still says where it landed, in
    // one line a person can read.
    const wrote = await olai(["surface", "capture", "add", "measure the alcove", "--url", url])
    expect(wrote.code).toBe(0)
    expect(wrote.out).toContain("captured into")
  } finally {
    server.kill()
  }
}, 60_000)

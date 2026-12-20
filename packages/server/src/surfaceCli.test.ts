/**
 * WHAT `olai surface` OFFERS AS ARGV, pinned as words.
 *
 * The projection is `@kolu/surface-cli`'s and its rules are tested there. What
 * is this repo's, and what nothing upstream can pin, is the shape THIS binary
 * ends up with: which argument is a position rather than a flag, which endpoint
 * flags exist, and what a caller sees when nothing is serving.
 *
 * ## THE ROW IS THE FIRST WORD, and it was not
 *
 * Every command below was `olai surface <verb>` over one flat table.
 * juspay/kolu#2234 gives this face a rooted bundle and mounts ONE SUBCOMMAND PER
 * ROW, so it is `olai surface outlines outlines_read` — the sibling key spelled in
 * the separator argv already has, which is the ruling on #546. `capture
 * capture` reads like a stutter and is not one: `capture` is a row whose whole
 * table is one verb of the same name.
 *
 * No server is started and none is needed — a `--help` never dials, and the
 * nothing-serving case is precisely the one where there is nothing to dial. So
 * these run against the source entry point directly, in a second or two.
 */

import { run } from "@kolu/child"
import { expect, test } from "bun:test"
import * as path from "node:path"

import { INSTALLED_URL, URL_ENV } from "./dial.ts"

const MAIN = path.join(import.meta.dirname, "main.ts")

/** One CLI run, with both channels and the code — a refusal is not an error to
 *  this function, it is the answer. A hang throws `Hung` with what the CLI
 *  printed, rather than burning bun's 30s timeout with no `said`. */
const olai = async (
  argv: ReadonlyArray<string>,
  env: Readonly<Record<string, string>> = {},
): Promise<{ readonly out: string; readonly err: string; readonly code: number }> => {
  const result = await run(process.execPath, [MAIN, ...argv], {
    // A DEAD ADDRESS BY DEFAULT: a case that forgets to name a server must not
    // reach the olai installed on this machine. A caller may override it.
    env: { ...process.env, OLAI_SURFACE_URL: "http://127.0.0.1:1", ...env },
    maxBuffer: 32 * 1024 * 1024,
    timeout: 10_000,
  })
  return { out: result.out, err: result.err, code: result.code ?? (result.ok ? 0 : 1) }
}

test("a capture's title is a POSITION, and a note is all else it takes", async () => {
  const { out } = await olai(["surface", "capture", "add", "--help"])
  // The one CLI-only ergonomic this verb is annotated with: `olai surface
  // capture add "…"` rather than `--title "…"`, because a title is the
  // whole point of the call and a flag would be ceremony around it. The
  // annotation is the ROW's now (`main.ts`'s `annotationsFor`) rather than one
  // map at the top of the face, which is what this case would notice if a row's
  // ergonomics stopped travelling with it.
  expect(out).toContain("[<title>]")
  expect(out).not.toContain("--title")
  expect(out).toContain("--text")
  // A capture is a title and a note (ruled, human 2026-08-23). The link field
  // and the free props map are gone — and `--props` in particular cannot come
  // back by accident, because it was the only way a caller could have named
  // `captured-by` at all.
  expect(out).not.toContain("--props")
}, 30_000)

test("every verb takes `--url`, and there is no socket anywhere", async () => {
  // Asked of `list`, which takes NO input of its own — so every flag on it is
  // the endpoint's or this face's, and nothing of the verb's can be mistaken
  // for one.
  const { out } = await olai(["surface", "list", "--help"])
  expect(out).toContain("--url")
  expect(out).not.toContain("--socket")
}, 30_000)

test("`list` opens no connection and answers from the build", async () => {
  // The one command that is the face's own table, read off the spec: it must
  // answer with no address named at all, and it is what a script loops over.
  // The helper's DEAD address is left in place: exit 0 is then the proof that
  // nothing was dialled, and a `list` that started dialling would fail here
  // rather than reach whichever olai this machine runs.
  const { out, code } = await olai(["surface", "list"])
  expect(code).toBe(0)
  expect(out).toContain("capture")
}, 30_000)

test("`--url` goes anywhere after `surface`", async () => {
  // The flag is declared on the PARENT as a shared flag, so effect/cli accepts
  // it before the plugin word, after it, and at the end — one grammar for one
  // decision, rather than a leaf flag every row has to redeclare.
  const nowhere = "http://127.0.0.1:2"
  const placed = [
    ["surface", "--url", nowhere, "outlines", "keys", "outlines"],
    ["surface", "outlines", "--url", nowhere, "keys", "outlines"],
    ["surface", "outlines", "keys", "outlines", "--url", nowhere],
  ] as const
  for (const argv of placed) {
    const { out, err, code } = await olai(argv)
    expect([argv.join(" "), code]).toEqual([argv.join(" "), 3])
    expect(err).toContain(`no surface at ${nowhere}`)
    // A named address is named; the default's provenance line belongs to the
    // case below.
    expect(err).not.toContain("from $")
    expect(out.trim()).toBe("")
  }
}, 60_000)

test("with no flag, a read calls the variable's address and says where it came from", async () => {
  const { out, err, code } = await olai(["surface", "outlines", "keys", "outlines"], {
    OLAI_SURFACE_URL: "http://127.0.0.1:1",
  })
  expect(code).toBe(3)
  expect(err).toContain("http://127.0.0.1:1 (from $OLAI_SURFACE_URL)")
  expect(out.trim()).toBe("")
}, 30_000)

test("nothing serving is exit 3, and it names the address it tried", async () => {
  // The arm a script branches on, and the useful half is the ADDRESS as the
  // caller spelled it — not the `/mcp` this client derived from it, which is a
  // path they never typed and cannot act on.
  const nowhere = "http://127.0.0.1:1"
  // `outlines keys outlines` and not `list`: `list` is this face's own table, read off
  // the spec without dialling anything, so it answers 0 with no server at all —
  // which is right, and is why it cannot be the verb that tests the dial.
  const { out, err, code } = await olai(["surface", "outlines", "keys", "outlines", "--url", nowhere])
  expect(code).toBe(3)
  expect(err).toContain(nowhere)
  expect(err).toContain("no surface at")
  // stdout is DATA, and a failure produced none.
  expect(out.trim()).toBe("")
}, 30_000)

test("`olai surface --help` is a page, not a dump of every verb", async () => {
  // The human, on master after the first cut: "where the fuck are docs for the
  // surface command?" — and right. There is no docs page for it (ruled): the
  // help IS the doc, so it has to read like one.
  const { out, code } = await olai(["surface", "--help"])
  expect(code).toBe(0)
  for (const said of [
    // A purpose line…
    "Call any verb of a running olai from a terminal",
    // …the groups, in the order somebody reads them. THEY NAME ROWS: they were
    // "Capture" / "Read" / "Search" / "Write" over verb names, and a group
    // naming a verb is a group naming something this parent command has no
    // subcommand for — which `surfaceHelp` refuses at BUILD, inside `main.ts`'s
    // module body, so `olai web` exited 1 before it served.
    "Capture",
    "Outlines and documents",
    "Search",
    // …an example a person can paste…
    'olai surface capture add "look into the new cabinets"',
    // …the two flags every verb takes, and where the answer goes — including
    // the one-line summary a write prints, which is the half a person acts on
    // and the half the ops layer's own answer has no room for.
    "--url",
    INSTALLED_URL,
    URL_ENV,
    "--json",
    "A write prints one line",
    "--json prints the whole",
    "`list` prints a table",
  ]) expect(out).toContain(said)
  // The flag is OPTIONAL now, and its one description lives in the parser's own
  // FLAGS section: a second sentence in the page would be one flag told twice.
  expect(out).not.toContain("required")
  // And NOT the flat alphabetical listing the renderer would otherwise print
  // under the page — two listings of one set, of which the flat one reads like
  // the truth because the renderer wrote it.
  expect(out).not.toContain("SUBCOMMANDS")
}, 30_000)

test("no `watch`, and no `--follow`, because the door pushes nothing", async () => {
  // `/mcp` answers one POST with one frame and 405s the SSE half, so a
  // subscription is not something this transport can carry. It is subtracted
  // from the projection rather than offered and then always failing — a caller
  // finds out what a face can do from `--help`.
  // Asked INSIDE a row, because that is where a reader is mounted now — a
  // `watch` at the top of `surface` would be exit 2 for naming no subcommand at
  // all, which is a weaker claim than the one this case makes.
  const { code } = await olai(["surface", "outlines", "watch", "outlines", "--url", "http://127.0.0.1:1"])
  expect(code).toBe(2)
  const { out } = await olai(["surface", "outlines", "get", "--help"])
  expect(out).not.toContain("--follow")
}, 30_000)

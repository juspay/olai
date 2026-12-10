import { expect, test } from "bun:test"
import { Effect, Schema } from "effect"
import { readingOf, setOf } from "@olai/format/testlib"
import { readConfiguration, warningsOnce, type Declarations } from "./config.ts"

const Config = Schema.Struct({
  mode: Schema.Literals(["quiet", "loud"]).pipe(Schema.withDecodingDefaultKey(Effect.succeed("quiet" as const)), Schema.annotate({ description: "how much to say" })),
  limit: Schema.Int.pipe(Schema.withDecodingDefaultKey(Effect.succeed(5)), Schema.annotate({ description: "how many" })),
  watch: Schema.Struct({ interval: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed("1m")), Schema.annotate({ description: "how often" })) })
    .pipe(Schema.withDecodingDefaultKey(Effect.succeed({ interval: "1m" })), Schema.annotate({ description: "pacing" })),
})
const declarations: Declarations = new Map([["example", Config], ["another", Config]])
const row = (custom: object = {}) => JSON.stringify({ id: "example", title: "example", ord: "a0", custom })
const read = (files: Record<string, string>, warn = (_: string) => {}, formerly: ReadonlyMap<string, string> = new Map()) =>
  readConfiguration(readingOf(setOf(files)), declarations, 1, warn, formerly)

test("no file and no row use every schema default", () => {
  expect(read({}).rows.get("example")?.config).toEqual({ mode: "quiet", limit: 5, watch: { interval: "1m" } })
  expect(read({}).file).toBeUndefined()
  expect(read({}).rows.get("example")?.values.every((one) => one.setBy === "default")).toBe(true)
})
test("top-level namespaces, child sections, typed values and authors share one revision", () => {
  const at = read({ "_olai/Settings.olai": row({ mode: "loud", limit: "12", on: "no" }) + '\n' + JSON.stringify({ id: "w", title: "watch", parent: "example", ord: "a0", custom: { interval: "2m" } }) })
  expect(at.rows.get("example")?.config).toEqual({ mode: "loud", limit: 12, watch: { interval: "2m" } })
  expect(at.rows.get("example")?.on).toBe(false)
  expect(at.rows.get("example")?.values.map((one) => one.setBy)).toEqual(["vault", "vault", "vault"])
  expect(at.rows.get("another")?.config.mode).toBe("quiet")
})
test("malformed leaves default independently and each shape is warned once", () => {
  const lines: string[] = []
  const warn = warningsOnce((line) => lines.push(line))
  const files = { "_olai/Settings.olai": row({ mode: "wrong", limit: "12", on: "maybe" }) }
  const first = read(files, warn)
  read(files, warn)
  expect(first.rows.get("example")?.config.mode).toBe("quiet")
  expect(first.rows.get("example")?.config.limit).toBe(12)
  expect(first.rows.get("example")?.on).toBeUndefined()
  expect(lines.length).toBe(2)
  expect(lines.join("\n")).toContain("example.mode")
})
test("a broken line defaults all namespaces and still names the file", () => {
  const lines: string[] = []
  const at = readConfiguration(readingOf(setOf({}, [], { "_olai/Settings.olai": "torn line" })), declarations, 1, line => lines.push(line))
  expect(lines).toEqual(["_olai/Settings.olai: malformed settings file; every row uses its defaults"])
  expect(at.broken).toContain("_olai/Settings.olai")
  expect(at.rows.get("example")?.config.mode).toBe("quiet")
  expect(at.rows.get("another")?.config.mode).toBe("quiet")
})
test("case-folded basename, shallowest path and deterministic ties decide", () => {
  const at = read({ "SETTINGS.olai": row({ mode: "loud" }), "_olai/Settings.olai": row({ mode: "quiet" }) })
  expect(at.file).toBe("SETTINGS.olai")
  expect(at.rows.get("example")?.config.mode).toBe("loud")
})

test("one invalid schema declaration cannot prevent other rows being read", () => {
  const lines: string[] = []
  const at = readConfiguration(readingOf(setOf({ "_olai/Settings.olai": row({ mode: "loud" }) })),
    new Map([...declarations, ["invalid", Schema.Struct({ required: Schema.String })]]), 1, line => lines.push(line))
  expect(at.rows.get("example")?.config.mode).toBe("loud")
  expect(lines.some(line => line.includes("invalid Config"))).toBe(true)
  expect(at.rows.get("invalid")?.values).toEqual([])
})


test("a refused file leaf publishes its raw text and problem beside the effective default", () => {
  const at = read({ "_olai/Settings.olai": row({ mode: "louder" }) })
  const value = at.rows.get("example")!.values.find(one => one.key === "mode")!
  expect(value).toMatchObject({ value: "quiet", setBy: "default", control: { kind: "choice", options: ["quiet", "loud"] }, problem: { raw: "louder" } })
  expect(value.problem!.why).toContain("quiet")
})

/** THE ROW A PERSON MAY HAVE FILED UNDER AN OLD WORD, with one setting on it. */
const EveryConfig = Schema.Struct({
  every: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed("15m")), Schema.annotate({ description: "how often" })),
})
const nowDeclarations: Declarations = new Map([["now", EveryConfig]])
const filed = (title: string, custom: object) => JSON.stringify({ id: `${title}-settings`, title, ord: "a0", custom })

test("a row filed under the word the plugin had gives its values to the current name", () => {
  const formerly = new Map([["now", "dashboard"]])
  const at = readConfiguration(readingOf(setOf({ "_olai/Settings.olai": filed("dashboard", { on: "no", every: "2h" }) })),
    nowDeclarations, 1, () => {}, formerly)
  expect(at.rows.get("now")?.on).toBe(false)
  expect(at.rows.get("now")?.config).toEqual({ every: "2h" })
  // THE NODE IS WHAT THE PANEL'S SWITCH AND A SETTING CHANGE WRITE THROUGH: a
  // reader that answered the old row's values but not its node would make the
  // next press add a second row and lose `every`.
  expect(at.rows.get("now")?.node).toEqual({ id: "dashboard-settings", file: "_olai/Settings.olai" })
})

test("with both titles the current one wins", () => {
  const formerly = new Map([["now", "dashboard"]])
  const file = [filed("dashboard", { on: "yes", every: "2h" }), filed("now", { on: "no", every: "30m" })].join("\n")
  const at = readConfiguration(readingOf(setOf({ "_olai/Settings.olai": file })), nowDeclarations, 1, () => {}, formerly)
  expect(at.rows.get("now")?.on).toBe(false)
  expect(at.rows.get("now")?.config).toEqual({ every: "30m" })
})

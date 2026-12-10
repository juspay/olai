import { restrictionIn } from "../binding.ts"
import { expect, test } from "bun:test"
import { Effect } from "effect"
import { type NodeAgent, UsageFailure } from "@olai/format"
import { readingOf, setOf } from "@olai/ops/testlib"
import { roster } from "./agents.ts"
import { newChat, itemLocations, seated, type NewChat } from "./new-chat.ts"

const NOTE = "notes/plan.md"

const fixture = () => {
  const texts: Record<string, string> = { "house.olai": '{"id":"kitchen","title":"kitchen remodel","ord":"a0"}\n' }
  const documents: Record<string, string> = { [NOTE]: "# Plan\n" }
  /** What the vault says is tied, by ITEM KEY — the roster the refusals are
   *  asked over, moved by a start exactly as a binding write would move it. */
  const ties = new Map<string, { engine: string; session: string | null; title: string }>()
  const events: string[] = []
  /** What the vault says each item's chat keeps, by ITEM KEY — written beside
   *  the tie by the one caller that can ask for it. */
  const restrictions = new Map<string, string>()
  let refuse: "start" | undefined
  const reading = () =>
    readingOf(setOf(texts, Object.entries(documents).map(([path, text]) => [path, text] as const)))
  const owner: NewChat = {
    read: Effect.sync(reading),
    start: (item, engine) => Effect.gen(function*() {
      events.push(`start:${engine}`)
      if (refuse === "start") {
        // A refused start still writes the engine, which is what makes the
        // retry land on this same item rather than on a second one.
        ties.set(item, { engine, session: null, title: item })
        return yield* new UsageFailure({ reason: "start refused" })
      }
      ties.set(item, { engine, session: "session", title: item })
      return { agent: engine, session: "session" }
    }),
    chats: () =>
      [...ties].map(([id, tie]): Pick<NodeAgent, "id" | "title" | "session"> => ({
        id,
        title: tie.title,
        session: tie.session,
      })),
    restrict: (item, keeps) =>
      Effect.sync(() => {
        events.push(`restrict:${item}:${keeps}`)
        restrictions.set(item, keeps)
      }),
  }
  return { owner, texts, documents, events, ties, restrictions, refuse: (value: typeof refuse) => { refuse = value } }
}

// ── the chat of a node or a note that exists ───────────────────────────

test("a node's own chat is started on the node, and nothing is minted", async () => {
  const it = fixture()
  const made = await Effect.runPromise(newChat(it.owner, { agent: "claude", item: { kind: "node", id: "kitchen" } }))
  expect(it.events).toEqual(["start:claude"])
  expect(made.node).toBe("kitchen")
  expect(made.to).toEqual({ agent: "claude", session: "session" })
})

test("a note's own chat is started on the note, keyed by its path", async () => {
  const it = fixture()
  const made = await Effect.runPromise(newChat(it.owner, { agent: "claude", item: { kind: "note", path: NOTE } }))
  expect(made.node).toBe(`/${NOTE}`)
  expect(it.events).toEqual(["start:claude"])
})

/**
 * A READ-ONLY CONVERSATION IS MARKED BEFORE IT IS SEATED, and the mark is on
 * the ITEM.
 *
 * The order is the whole of the test: a start writes the tie and the caller
 * delivers its first message against it, so a restriction written afterwards
 * would be a turn that ran unrestricted. Being on the item is what makes it
 * survive a restart and a fresh start of this same chat.
 */
test("a read-only chat is restricted before it is started, on the item", async () => {
  const it = fixture()
  await Effect.runPromise(newChat(it.owner, {
    agent: "claude",
    item: { kind: "note", path: NOTE },
    readOnly: { keeps: "now" },
  }))
  expect(it.events).toEqual([`restrict:/${NOTE}:now`, "start:claude"])
  expect(it.restrictions.get(`/${NOTE}`)).toBe("now")
})

/** ...AND ONE THAT READS ONLY THE LISTS carries that word in the same mark,
 *  so a fresh start of the chat, which reads the item's mark again, is
 *  narrowed the same way. The wording a Now chat stored before, `reads
 *  directory`, reads back as the same rule, so that chat needs no new pick. */
test("a chat that reads only the lists writes that word beside the tie, and both stored wordings read back as it", async () => {
  const it = fixture()
  await Effect.runPromise(newChat(it.owner, {
    agent: "claude",
    item: { kind: "note", path: NOTE },
    readOnly: { keeps: "now", reads: "lists" },
  }))
  expect(it.events).toEqual([`restrict:/${NOTE}:now reads lists`, "start:claude"])
  expect(restrictionIn(it.restrictions.get(`/${NOTE}`)!)).toEqual({ keeps: "now", reads: "lists" })
  expect(restrictionIn("now reads directory")).toEqual({ keeps: "now", reads: "lists" })
  expect(restrictionIn("now")).toEqual({ keeps: "now" })
})

test("an ordinary chat is restricted by nothing", async () => {
  const it = fixture()
  await Effect.runPromise(newChat(it.owner, { agent: "claude", item: { kind: "node", id: "kitchen" } }))
  expect(it.events).toEqual(["start:claude"])
  expect(it.restrictions.size).toBe(0)
})

test("an item that already has a started chat is refused by name, and nothing is started", async () => {
  const it = fixture()
  await Effect.runPromise(newChat(it.owner, { agent: "claude", item: { kind: "note", path: NOTE } }))
  it.ties.set(`/${NOTE}`, { engine: "claude", session: "session", title: "plan" })
  it.events.length = 0
  const second = await Effect.runPromise(Effect.result(newChat(it.owner, { agent: "claude", item: { kind: "note", path: NOTE } })))
  if (second._tag !== "Failure") throw new Error("a second chat was started on one item")
  expect(second.failure.message).toBe("“plan” already has a chat; no conversation was created")
  expect(it.events).toEqual([])
})

test("a tie whose start was refused is started again on the SAME item", async () => {
  const it = fixture()
  it.refuse("start")
  const first = await Effect.runPromise(newChat(it.owner, { agent: "claude", item: { kind: "note", path: NOTE } }))
  expect(first.refusal).toBe("start refused")
  it.refuse(undefined)
  const second = await Effect.runPromise(newChat(it.owner, { agent: "claude", item: { kind: "note", path: NOTE } }))
  expect(second.node).toBe(first.node)
  expect(second.to).toEqual({ agent: "claude", session: "session" })
  expect(it.events).toEqual(["start:claude", "start:claude"])
})

test("an item olai does not hold is refused before anything is started", async () => {
  const it = fixture()
  for (
    const item of [
      { kind: "note", path: "notes/gone.md" },
      { kind: "node", id: "nobody" },
    ] as const
  ) {
    const missing = await Effect.runPromise(Effect.result(newChat(it.owner, { agent: "claude", item })))
    expect(missing._tag).toBe("Failure")
    if (missing._tag !== "Failure") throw new Error("unreachable")
    expect(missing.failure.message).toContain("to talk about; no conversation was created")
  }
  expect(it.events).toEqual([])
})

test("the start is seated against the reading the refusal was asked over", async () => {
  const it = fixture()
  let seen = false
  const owner: NewChat = { ...it.owner, start: (node, _engine, committed) => Effect.sync(() => {
    expect(committed.derived.byId.has(node)).toBe(true)
    seen = true
    return null
  }) }
  await Effect.runPromise(newChat(owner, { agent: "claude", item: { kind: "node", id: "kitchen" } }))
  expect(seen).toBe(true)
})

/**
 * THE FIRST MESSAGE OF A NEW CHAT CARRIES WHAT IT IS ABOUT (`seated`).
 *
 * What the agent is taught is read off the ROSTER, by the conversation it is
 * having — so the roster has to carry the tie the start just wrote by the time
 * the start returns, which is when both callers send their first message. The
 * claim below is the ORDER and not a delay: the reading the gate answers with
 * after the start already has the tie, and the roster is levelled with it
 * before anything is said.
 */
test("the roster carries the tie the start wrote by the time the start returns", async () => {
  const documents: Record<string, string> = { [NOTE]: "# Plan\n" }
  const reading = () => readingOf(setOf({}, Object.entries(documents).map(([path, text]) => [path, text] as const)))
  const rows = roster()
  const to = { agent: "claude", session: "sess-1" }
  const committed = reading()
  // The seat: the tie is written into the note's own front matter, which is
  // what the next reading of the gate holds.
  const start = Effect.sync(() => {
    documents[NOTE] = `---\nchat-agent-session: ${to.agent}:${to.session}\n---\n# Plan\n`
    return to
  })
  const seat = await Effect.runPromise(seated({
    committed,
    level: (at) => { rows.seen(at) },
    read: Effect.sync(reading),
    start,
  }))
  expect(seat).toEqual(to)
  // WHAT THE TEACHING ASKS, in the middle of the send that follows: whose
  // agent this conversation is. A roster still level with the pre-tie reading
  // answers `null`, and the first message goes out with no contract at all.
  expect(rows.agentAt(to)?.id).toBe(`/${NOTE}`)
})

// ── which node or note a new chat can be about ─────────────────────────

const vault = () => readingOf(setOf({
  "work.olai": Array.from({ length: 100 }, (_, index) => JSON.stringify({ id: `n${index}`, title: `Work ${index}`, ord: `a${index}` })).join("\n"),
  "_olai/Settings.olai": '{"id":"settings","title":"Work settings","ord":"a0"}',
}, [
  ["notes/work.md", "# Work\n"],
  ["notes/other.md", "# Other\n"],
  ["plugins/swatch/README.md", "# Swatch\n"],
  ["_olai/Hidden.md", "# Work hidden\n"],
]))

test("a typed search answers nodes and notes, each kind capped, machinery excluded", () => {
  const reading = vault()
  const query = { filter: "Work", limit: 5, keys: [] }
  const few = itemLocations(reading, query).items
  expect(few.filter(one => one.kind === "node")).toHaveLength(5)
  expect(few.filter(one => one.kind === "note").map(one => one.key)).toEqual(["/notes/work.md"])
  expect(itemLocations(reading, { ...query, limit: 1000 }).items.filter(one => one.kind === "node")).toHaveLength(20)
  expect(itemLocations(reading, { ...query, filter: "" }).items).toEqual([])
  // `_olai` is olai's own machinery, node and note alike.
  expect(few.some(one => one.file.startsWith("_olai/"))).toBe(false)
})

test("a README is named after its folder, so no two plugin chats share a word", () => {
  const found = itemLocations(vault(), { filter: "swatch", limit: 20, keys: [] }).items
  expect(found.map(one => [one.key, one.title]))
    .toEqual([["/plugins/swatch/README.md", "swatch"]])
})

test("keys are answered whatever is typed, and an item that is not there is simply absent", () => {
  const found = itemLocations(vault(), { filter: "", limit: 20, keys: ["n99", "/notes/other.md", "settings", "/notes/gone.md"] })
  expect(found.items.map(one => one.key)).toEqual(["n99", "/notes/other.md"])
})

/** THE ROWS THE ONE-TIME MOVE LEAVES BEHIND (`./move.ts` refuses them: an
 *  outline, a picture, a plugin's page), whose titles are markdown links. The
 *  roster, the chat page and the outline all draw `house`; so does this list,
 *  and so does every ancestor it names a trail with. */
test("a row titled as one markdown link is listed by its label, ancestors included", () => {
  const reading = readingOf(setOf({
    "house.olai": [
      '{"id":"whole","ord":"a0","title":"[house](/house.olai)"}',
      '{"id":"handle","parent":"whole","ord":"a0","title":"[handle](/art/handle.png)"}',
    ].join("\n"),
  }, []))
  const found = itemLocations(reading, { filter: "", limit: 20, keys: ["whole", "handle"] }).items
  expect(found.map(one => [one.title, one.path]))
    .toEqual([["house", []], ["handle", ["house"]]])
  // ...and the raw record text is not what is searched either: a person types
  // what the list drew.
  expect(itemLocations(reading, { filter: "art/handle.png", limit: 20, keys: [] }).items).toEqual([])
  expect(itemLocations(reading, { filter: "handle", limit: 20, keys: [] }).items.map(one => one.title))
    .toEqual(["handle"])
})

/**
 * THE WORD A RESTRICTION KEEPS may be the word its plugin had: a Now chat
 * written before the row was called `now` still keeps that row's tools.
 */
test("a kept word is mapped to the word the plugin has now, and unmapped without a map", () => {
  const current = (word: string): string => word === "dashboard" ? "now" : word
  expect(restrictionIn("dashboard reads lists", current)).toEqual({ keeps: "now", reads: "lists" })
  expect(restrictionIn("dashboard", current)).toEqual({ keeps: "now" })
  expect(restrictionIn("dashboard reads lists")).toEqual({ keeps: "dashboard", reads: "lists" })
  expect(restrictionIn("dashboard")).toEqual({ keeps: "dashboard" })
})

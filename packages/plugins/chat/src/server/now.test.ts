import { expect, test } from "bun:test"

import { chatsAttention } from "./now.ts"

const row = (over: Partial<Parameters<typeof chatsAttention>[0][number]>) => ({
  id: "/cabinets.md",
  kind: "note" as const,
  file: "cabinets.md",
  title: "cabinets",
  standing: "idle" as const,
  said: null,
  seen: null,
  ...over,
})

test("chats waiting on an answer come first and are held, then unread ones; read chats are not waiting", () => {
  const reading = chatsAttention([
    row({ id: "/garden.md", file: "garden.md", title: "garden", said: { text: "the beds are dug", at: "2026-08-12T08:00:00Z" }, seen: null }),
    row({ standing: "needs-you", said: { text: "oak or birch?", at: "2026-08-12T09:02:00Z" } }),
    row({ id: "/house.md", file: "house.md", title: "house", said: { text: "done", at: "2026-08-12T07:00:00Z" }, seen: "2026-08-12T07:00:00Z" }),
  ])
  expect(reading.items).toEqual([
    { id: "/cabinets.md", label: "cabinets", detail: "waiting on your answer", href: "/chat/cabinets.md", tone: "notice", at: "2026-08-12T09:02:00Z", held: true },
    { id: "/garden.md", label: "garden", detail: "unread", href: "/chat/garden.md", tone: "quiet", at: "2026-08-12T08:00:00Z" },
  ])
})

test("nothing a chat said is handed in, and the Now chat itself is left out", () => {
  const reading = chatsAttention([
    row({ standing: "needs-you", said: { text: "oak or birch?", at: "2026-08-12T09:02:00Z" } }),
    row({ id: "/_olai/Now.md", file: "_olai/Now.md", title: "Now", said: { text: "sorted", at: "2026-08-12T09:10:00Z" } }),
  ])
  expect(reading.items.map((item) => item.id)).toEqual(["/cabinets.md"])
  expect(JSON.stringify(reading)).not.toContain("oak or birch")
})

test("a node's chat is named by its row's title, and links to its chat page", () => {
  const reading = chatsAttention([row({ id: "kitchen", kind: "node", file: "house.olai", title: "kitchen remodel #home", standing: "needs-you" })])
  expect(reading.items[0]!.href).toBe("/chat/kitchen")
  expect(reading.items[0]!.label).toBe("kitchen remodel #home")
})

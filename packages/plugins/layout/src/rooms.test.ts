import { describe, expect, test } from "bun:test"
import type { Room } from "./index.ts"
import { besideOf, frontOf, hrefOf, inOrder, noted, parseMemory, printMemory, stepped } from "./rooms.ts"

const room = (over: Partial<Room> & Pick<Room, "id" | "order" | "label" | "home">): Room =>
  ({ Glyph: (() => null) as never, ...over })

const holdsNow = (href: string) =>
  href === "/" || href === "/now" || href.startsWith("/now/") || href.startsWith("/now?")
const holdsChats = (href: string) => href === "/chats" || href.startsWith("/chat/")

const NOW = room({ id: "now", order: 10, label: "Now", home: "/", holds: holdsNow })
const FILES = room({ id: "files", order: 20, label: "Files", home: "/files", List: () => null as never })
const CHATS = room({ id: "chats", order: 30, label: "Chats", home: "/chats", holds: holdsChats, List: () => null as never })
const ROOMS = [CHATS, FILES, NOW] as const

describe("which room is in front", () => {
  test("Now owns the front page and its own addresses", () => {
    expect(frontOf(ROOMS, ["/"])?.id).toBe("now")
    expect(frontOf(ROOMS, ["/now/agenda"])?.id).toBe("now")
  })

  test("Files owns every address no other room claims", () => {
    for (const href of ["/?q=x", "/#abc", "/house.olai", "/files"]) {
      expect(frontOf(ROOMS, [href])?.id).toBe("files")
    }
  })

  test("Chats owns its list and every conversation page", () => {
    expect(frontOf(ROOMS, ["/chat/abc"])?.id).toBe("chats")
    expect(frontOf(ROOMS, ["/chats"])?.id).toBe("chats")
  })

  test("the first pane whose address a room holds decides", () => {
    expect(frontOf(ROOMS, ["/house.olai", "/chat/abc"])?.id).toBe("chats")
    expect(frontOf(ROOMS, ["/", "/chat/abc"])?.id).toBe("now")
  })

  test("without a room that declares no holds an unclaimed address belongs to no room", () => {
    expect(frontOf([NOW, CHATS], ["/house.olai"])).toBeUndefined()
  })

  test("with no rooms there is no front room", () => {
    expect(frontOf([], ["/"])).toBeUndefined()
  })
})

describe("the address a room's word opens", () => {
  const memory = { files: "/house.olai" }

  test("the room in front answers its home", () => {
    expect(hrefOf(FILES, FILES, memory)).toBe("/files")
  })

  test("another room answers its remembered address, else its home", () => {
    expect(hrefOf(FILES, NOW, memory)).toBe("/house.olai")
    expect(hrefOf(CHATS, NOW, memory)).toBe("/chats")
  })
})

describe("remembering each room's address", () => {
  test("stores the address under the front room's id", () => {
    expect(noted({}, FILES, "/house.olai")).toEqual({ files: "/house.olai" })
  })

  test("returns the same object when nothing changed or there is no front room", () => {
    const memory = { files: "/house.olai" }
    expect(noted(memory, FILES, "/house.olai")).toBe(memory)
    expect(noted(memory, undefined, "/house.olai")).toBe(memory)
  })
})

describe("the stored memory", () => {
  test("drops malformed entries", () => {
    expect(parseMemory(null)).toEqual({})
    expect(parseMemory("{")).toEqual({})
    expect(parseMemory("[]")).toEqual({})
    expect(parseMemory('{"files":3}')).toEqual({})
    expect(parseMemory('{"files":"house.olai"}')).toEqual({})
    expect(parseMemory('{"files":"//elsewhere"}')).toEqual({})
  })

  test("keeps every address that starts with a single slash and round-trips", () => {
    const memory = { now: "/now/agenda", files: "/house.olai?q=x#row", chats: "/chats" }
    expect(parseMemory(printMemory(memory))).toEqual(memory)
  })
})

describe("stepping through the rooms", () => {
  test("steps to the next and previous by order, wrapping, and sorts an out-of-order list", () => {
    expect(inOrder(ROOMS).map((one) => one.id)).toEqual(["now", "files", "chats"])
    expect(stepped(ROOMS, NOW, 1)?.id).toBe("files")
    expect(stepped(ROOMS, FILES, 1)?.id).toBe("chats")
    expect(stepped(ROOMS, CHATS, 1)?.id).toBe("now")
    expect(stepped(ROOMS, NOW, -1)?.id).toBe("chats")
    expect(stepped(ROOMS, CHATS, -1)?.id).toBe("files")
  })

  test("with no front room the first one in order is stepped to", () => {
    expect(stepped(ROOMS, undefined, 1)?.id).toBe("now")
  })
})

describe("whose list is drawn beside the page", () => {
  test("a room with a list, beside a page that is not its home", () => {
    expect(besideOf(FILES, ["/house.olai"])?.id).toBe("files")
  })

  test("no list beside the room's own home", () => {
    expect(besideOf(FILES, ["/files"])).toBeUndefined()
  })

  test("no list when any pane shows the room's own page, in either order", () => {
    expect(besideOf(FILES, ["/house.olai", "/files"])).toBeUndefined()
    expect(besideOf(FILES, ["/files", "/house.olai"])).toBeUndefined()
    expect(besideOf(CHATS, ["/chat/kitchen", "/chats"])).toBeUndefined()
    expect(besideOf(CHATS, ["/chats", "/chat/kitchen"])).toBeUndefined()
  })

  test("a room without a list has none beside its pages", () => {
    expect(besideOf(NOW, ["/now/agenda"])).toBeUndefined()
    expect(besideOf(undefined, ["/house.olai"])).toBeUndefined()
  })

  test("a room with a list draws it beside a chat's page", () => {
    expect(besideOf(CHATS, ["/chat/abc"])?.id).toBe("chats")
  })
})

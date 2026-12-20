/**
 * WHERE `olai surface` GOES, and whether this command may go there.
 *
 * The address is decided over plain values, so every case here runs with
 * nothing serving: `--url`, then `$OLAI_SURFACE_URL`, then the installed olai's
 * address for a command that only reads. A command that CHANGES something is
 * refused unless a person named the olai — a read of the wrong olai shows the
 * wrong answer, and a write to one changes somebody's directory. The refusal is
 * the library's `EndpointUsage`, which a caller sees as exit 2.
 *
 * `resolveAt` is the whole decision, and it answers a thunk this file never
 * calls, so no case here dials anything. What is left is the one derivation
 * that is not a policy: from the address a person typed to the door this client
 * speaks to.
 */

import { EndpointUsage } from "@kolu/surface-cli"
import { expect, test } from "bun:test"
import { Effect, Option, Result } from "effect"
import { MCP_PATH } from "olai-plugin-mcp/testlib"

import { endpointOf, INSTALLED_URL, refusalOf, resolveAt, URL_ENV, itemAddress } from "./dial.ts"
import { mcpUrl } from "./mcpClient.ts"

type Flags = Parameters<typeof endpointOf>[0]

/** One resolution, unwrapped: success or failure, never a dial. */
const settled = (
  flags: Flags,
  variable: string | undefined,
  request: { readonly mutates: boolean },
) => Effect.runPromise(Effect.result(resolveAt(flags, variable, request)))

const SOME = (url: string): Flags => ({ url: Option.some(url) })
const NONE: Flags = { url: Option.none() }

test("a flag wins over the variable, and is named", () => {
  expect(endpointOf(SOME("https://vault.example"), "http://127.0.0.1:2")).toEqual({
    url: "https://vault.example",
    where: "https://vault.example",
    named: true,
  })
})

test("with no flag the variable names the address, and is named", () => {
  const at = endpointOf(NONE, "http://127.0.0.1:2")
  expect(at.url).toBe("http://127.0.0.1:2")
  expect(at.named).toBe(true)
  expect(at.where).toContain(`from $${URL_ENV}`)
})

test("with neither, the installed address is the read's default and is not named", () => {
  const at = endpointOf(NONE, undefined)
  expect(at.url).toBe(INSTALLED_URL)
  expect(at.named).toBe(false)
  expect(at.where).toContain(INSTALLED_URL)
  expect(at.where).toContain("--url")
})

test("an empty variable is as if unset", () => {
  const at = endpointOf(NONE, "")
  expect(at.url).toBe(INSTALLED_URL)
  expect(at.named).toBe(false)
})

test("an empty flag is a named address, never a fall-through", () => {
  const at = endpointOf(SOME(""), "http://127.0.0.1:2")
  expect(at.url).toBe("")
  expect(at.named).toBe(true)
})

test("a named address is never refused, whatever the command does", () => {
  const at = endpointOf(SOME("http://127.0.0.1:2"), undefined)
  expect(refusalOf(at, { mutates: false })).toBeNull()
  expect(refusalOf(at, { mutates: true })).toBeNull()
})

test("the default address is allowed for a read and refused for a change", () => {
  const at = endpointOf(NONE, undefined)
  expect(refusalOf(at, { mutates: false })).toBeNull()
  const why = refusalOf(at, { mutates: true })
  expect(why).toContain("--url")
  expect(why).toContain(URL_ENV)
})

test("resolving a change with no address fails as a usage error, and dials nothing", async () => {
  const outcome = await settled(NONE, undefined, { mutates: true })
  expect(Result.isFailure(outcome)).toBe(true)
  if (!Result.isFailure(outcome)) throw new Error("a change with no address resolved")
  expect(outcome.failure).toBeInstanceOf(EndpointUsage)
})

test("resolving a read with no address calls the installed olai", async () => {
  const outcome = await settled(NONE, undefined, { mutates: false })
  if (!Result.isSuccess(outcome)) throw new Error("a read with no address was refused")
  expect(outcome.success.where).toContain(INSTALLED_URL)
})

test("a variable satisfies a change, and the endpoint says where it came from", async () => {
  const outcome = await settled(NONE, "http://127.0.0.1:2", { mutates: true })
  if (!Result.isSuccess(outcome)) throw new Error("a change named by the variable was refused")
  expect(outcome.success.where).toContain(`from $${URL_ENV}`)
})

test("finds `/mcp` from a bare origin, a trailing slash, or a mounted path", () => {
  // One door, spelled however a person happens to spell the address of it. The
  // last case is a server behind a reverse proxy that mounts it under a prefix,
  // which is exactly the deployment the remote story is about.
  expect(mcpUrl("http://127.0.0.1:7714")).toBe("http://127.0.0.1:7714/mcp")
  expect(mcpUrl("http://127.0.0.1:7714/")).toBe("http://127.0.0.1:7714/mcp")
  expect(mcpUrl("https://vault.example/")).toBe("https://vault.example/mcp")
  expect(mcpUrl("https://vault.example/anything")).toBe("https://vault.example/mcp")
})

test("the path it derives is the path the route is mounted at", () => {
  // The client spells `/mcp` itself rather than importing it from the route,
  // because that module pulls the MCP SDK into every `olai surface` invocation
  // including the ones that dial nothing. This is the pin that keeps the two
  // spellings one fact.
  expect(mcpUrl("http://x.invalid")).toBe(`http://x.invalid${MCP_PATH}`)
})

test("refuses an address that is not one, before anything is dialled", () => {
  // Named for the FLAG, because that is what the reader has to change. A
  // sentence about URL parsing would leave them looking at the verb.
  expect(() => mcpUrl("127.0.0.1:7714")).toThrow(/--url/)
  expect(() => mcpUrl("")).toThrow(/--url/)
})

test("refuses a scheme this client cannot speak, naming what --url is for", () => {
  // `file:` and `ws:` both parse as URLs, so the scheme is a second question and
  // not the same one. A `ws://` in particular is the shape somebody would reach
  // for by analogy with the browser's socket — which is a different face
  // entirely, and one this door is deliberately not.
  expect(() => mcpUrl("file:///home/alice/notes")).toThrow(/olai web/)
  expect(() => mcpUrl("ws://127.0.0.1:7714")).toThrow(/olai web/)
})

test("fills the item template the server publishes, and refuses any other spelling", () => {
  // The template a collection publishes beside its key set: `{+id}` is kolu's
  // spelling since juspay/kolu#2393, and a fill that does not know it reads the
  // template ITSELF — the read that comes back is `has no value yet` for a name
  // the collection does hold, which is a capture a terminal wrote and could not
  // read back.
  const template = (placeholder: string) =>
    `surface://collections/outlines/outlines/${placeholder}`
  expect(itemAddress(template("{+id}"), "_olai/Inbox.olai")).toBe(
    "surface://collections/outlines/outlines/_olai/Inbox.olai",
  )
  // A name that is not address-shaped stays one segment, and a literal `%`
  // survives as `%25` rather than turning into an escape.
  expect(itemAddress(template("{+id}"), "a b:c%d")).toBe(
    "surface://collections/outlines/outlines/a%20b%3Ac%25d",
  )
  // The OLD spelling is refused rather than filled: the server tolerates it,
  // but that is the server tolerating an old client, not a contract to build
  // against — a fill that quietly handled both would keep working through the
  // next change to the published address.
  expect(() => itemAddress(template("{id}"), "x")).toThrow(/does not carry \{\+id\}/)
  // Nothing to fill is a publisher's defect, named rather than read as-is.
  expect(() => itemAddress("surface://collections/outlines/outlines", "x")).toThrow(
    /does not carry \{\+id\}/,
  )
})

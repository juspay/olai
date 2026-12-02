import { expect, test } from "bun:test"

import { jointlessInbound, jointlessOutbound } from "./names.ts"

const call = (name: string, id: number | null = 1) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: { name, arguments: {} },
})

test("a `tools/call` name is the jointed spelling, and nothing else in the frame moves", () => {
  const inbound = jointlessInbound(call("markdownRead"))
  expect(inbound).toEqual({
    forward: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "markdown_read", arguments: {} },
    },
  })
})

test("a name this address cannot read is refused, and nothing is dispatched", () => {
  for (const name of ["markdown_read", "a_3", "a.b"]) {
    expect(jointlessInbound(call(name))).toEqual({ refused: { id: 1, name } })
  }
  expect(jointlessInbound(call("markdown_read", null))).toEqual({
    refused: { id: null, name: "markdown_read" },
  })
})

test("every other method, a missing name, and a frame that is not an object cross as they are", () => {
  const listed = { jsonrpc: "2.0", id: 1, method: "tools/list" }
  expect(jointlessInbound(listed)).toEqual({ forward: listed })
  const anonymous = { jsonrpc: "2.0", id: 1, method: "tools/call", params: {} }
  expect(jointlessInbound(anonymous)).toEqual({ forward: anonymous })
  expect(jointlessInbound(null)).toEqual({ forward: null })
})

const LIST = { jsonrpc: "2.0", id: 1, method: "tools/list" }

test("a `tools/list` answer lists every tool under its jointless name, and leaves out one with none", () => {
  const reply = {
    jsonrpc: "2.0",
    id: 1,
    result: {
      tools: [
        { name: "markdown_read", description: "one" },
        { name: "a_3", description: "no jointless spelling" },
        { name: "outlines_done" },
      ],
    },
  }
  expect(jointlessOutbound(reply, LIST)).toEqual({
    jsonrpc: "2.0",
    id: 1,
    result: { tools: [{ name: "markdownRead", description: "one" }, { name: "outlinesDone" }] },
  })
})

test("a reply to another method crosses untouched, even when it carries a tools list", () => {
  const reply = { jsonrpc: "2.0", id: 1, result: { tools: [{ name: "markdown_read" }] } }
  expect(jointlessOutbound(reply, call("markdownRead"))).toBe(reply)
})

test("an error reply crosses untouched", () => {
  const reply = { jsonrpc: "2.0", id: 1, error: { code: -32602, message: "refused" } }
  expect(jointlessOutbound(reply, LIST)).toBe(reply)
})

test("a notification's `null` crosses untouched", () => {
  expect(jointlessOutbound(null, { jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull()
})

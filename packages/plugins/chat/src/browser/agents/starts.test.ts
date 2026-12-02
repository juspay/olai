/** The three things a row's start gesture can be in the middle of, and the
 *  one rule that is easy to get wrong: a SECOND press is the end of the first
 *  one's reason (`./starts.ts`). */
import { expect, test } from "bun:test"

import { createStarts } from "./starts.ts"

test("a node nobody has pressed is saying nothing", () => {
  expect(createStarts().at("kitchen")).toBeNull()
})

test("a press is in flight on its engine, and a failure keeps its sentence", () => {
  const starts = createStarts()
  starts.began("kitchen", "opencode")
  expect(starts.at("kitchen")).toEqual({ kind: "starting", engine: "opencode" })
  // Nothing else is touched: two rows can be waiting on two agents.
  expect(starts.at("hinges")).toBeNull()
  starts.ended("kitchen", "Could not download opencode: HTTP 503")
  expect(starts.at("kitchen")).toEqual({ kind: "failed", why: "Could not download opencode: HTTP 503" })
})

test("a start that worked leaves nothing behind, and a second press clears the last reason", () => {
  const starts = createStarts()
  starts.began("kitchen", "opencode")
  starts.ended("kitchen", null)
  expect(starts.at("kitchen")).toBeNull()
  starts.ended("kitchen", "HTTP 503")
  // THE PRESS IS WHAT TAKES THE REASON AWAY. A sentence that outlived the
  // attempt it was about is the bug the durable line would otherwise be:
  // a row saying why nothing happened while something is happening.
  starts.began("kitchen", "omp")
  expect(starts.at("kitchen")).toEqual({ kind: "starting", engine: "omp" })
})

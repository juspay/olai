import { describe, expect, test } from "bun:test"

import { replyOf } from "./reply.ts"
import { toolRow } from "./rows.testlib.ts"

const ANSWER = { id: "order", sort: "done" }

describe("the reply olai draws", () => {
  test("is the row's reply while the call has not failed", () => {
    expect(replyOf(toolRow({ row: "outlines", reply: ANSWER, status: "completed" }))).toEqual(ANSWER)
  })

  test("is none on a failed row", () => {
    expect(replyOf(toolRow({ row: "outlines", reply: ANSWER, status: "failed" }))).toBeUndefined()
  })
})

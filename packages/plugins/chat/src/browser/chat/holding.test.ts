/**
 * A drop, sorted by the one gate.
 *
 * {@link sorting} is the MIXED drop: pictures and something else, let go of
 * together, judged before any of it is sent — a value in and a value out, so
 * it is a unit test.
 *
 * The same rule seen from the other side is what happens to those answers
 * afterwards: `createHolding`'s `take` collects the gate's reasons and the
 * server's and says them once. That half is a write followed by a read, so it
 * is held where writes land and effects run, in `./holding.browsertest.ts`.
 */

import { expect, test } from "bun:test"

import { sorting } from "./holding.ts"

const file = (name: string, type: string) => new File([new Uint8Array(3)], name, { type })

test("a drop of pictures is taken whole, in the order it arrived", () => {
  const dropped = [file("one.png", "image/png"), file("two.jpg", "image/jpeg")]
  const { taking, refusals } = sorting(dropped)

  expect(taking.map((each) => each.name)).toEqual(["one.png", "two.jpg"])
  expect(refusals).toEqual([])
})

test("a mixed drop takes what it can and owes a refusal for the rest", () => {
  const { taking, refusals } = sorting([
    file("shot.png", "image/png"),
    file("notes.txt", "text/plain"),
    file("archive.zip", "application/zip"),
    file("logo.svg", "image/svg+xml"),
  ])

  // The pictures and the DOCUMENTS are not held hostage by the files beside
  // them, and their order is unchanged by the removal.
  expect(taking.map((each) => each.name)).toEqual(["shot.png", "notes.txt"])
  // BOTH of them are named — this is the whole point. One refusal per file,
  // said together, so a drop cannot lose a file quietly.
  expect(refusals.length).toBe(2)
  expect(refusals[0]).toContain("archive.zip")
  expect(refusals[1]).toContain("logo.svg")
})

test("an SVG is refused, whatever the drag calls it", () => {
  // A picture as far as the drag is concerned; a document that can script as
  // far as this app is. WHY it is refused is `@olai/surface`'s to say and its
  // own test's to pin — what this one claims is that the answer reaches the
  // refused pile rather than the upload.
  const { taking, refusals } = sorting([file("logo.svg", "image/svg+xml")])

  expect(taking).toEqual([])
  expect(refusals.length).toBe(1)
})

test("what is judged is the name that will be SENT, not the one dragged", () => {
  // A clipboard picture often arrives with no usable name at all. The upload
  // names it after its type, so the gate has to be asked about that name —
  // judging the raw one would refuse exactly what paste goes on to accept.
  const { taking, refusals } = sorting([file("image", "image/webp")])

  expect(taking.length).toBe(1)
  expect(refusals).toEqual([])
})

test("nothing dropped is nothing taken and nothing said", () => {
  expect(sorting([])).toEqual({ taking: [], refusals: [] })
})


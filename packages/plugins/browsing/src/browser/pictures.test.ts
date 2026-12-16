import { expect, test } from "bun:test"
import { Effect, Fiber, Stream } from "effect"
import type { Frame } from "../wire.ts"
import { watchPictures } from "./pictures.ts"

const picture: Frame = {
  _tag: "frame",
  jpeg: "JPEG1",
  meta: { deviceWidth: 640, deviceHeight: 400, pageScaleFactor: 1, scrollOffsetX: 0, scrollOffsetY: 0, timestamp: 1 },
}

const watched = () => {
  const drawn: Array<string> = []
  const said: Array<string> = []
  return { drawn, said, hand: { draw: (frame: { readonly jpeg: string }) => { drawn.push(frame.jpeg) }, say: (words: string) => { said.push(words) } } }
}

test("a picture stream that fails says why there are no more pictures", async () => {
  const failed = watched()
  await Effect.runPromise(watchPictures(Stream.concat(Stream.succeed(picture), Stream.fail(new Error("the frame did not decode"))), failed.hand))
  expect(failed.drawn).toEqual(["JPEG1"])
  expect(failed.said).toEqual(["The picture stopped: the frame did not decode"])

  const died = watched()
  await Effect.runPromise(watchPictures(Stream.die(new Error("the server broke")), died.hand))
  expect(died.said).toEqual(["The picture stopped: the server broke"])
})

test("a refusal is said as the row worded it, and a pane leaving says nothing", async () => {
  const refused = watched()
  await Effect.runPromise(watchPictures(Stream.succeed<Frame>({ _tag: "refused", says: "This tab was closed." }), refused.hand))
  expect(refused.said).toEqual(["This tab was closed."])

  const leaving = watched()
  const fiber = Effect.runFork(watchPictures(Stream.never, leaving.hand))
  await Effect.runPromise(Fiber.interrupt(fiber))
  expect(leaving.said).toEqual([])
})

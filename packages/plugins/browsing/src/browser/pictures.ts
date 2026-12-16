/**
 * A PANE'S PICTURE STREAM, read to its end: every frame is handed to be
 * drawn, a refusal is said as the row worded it, and a stream that FAILS is
 * said too. It used to be dropped without a word, which left a pane showing
 * "Waiting for the page…" for good with nothing to say why. A dropped
 * connection never reaches here (the stream's own retry fence replays it), so
 * what does is a failure the person is told about. The pane leaving
 * interrupts the stream, and that says nothing.
 */
import { Cause, Effect, Stream } from "effect"
import type { Frame } from "../wire.ts"

/** What a failure says, in the pane's words: the row's own sentence when it
 *  carries one, an error's message, or the value as it is. */
export const sayOf = (failure: unknown): string => {
  const says = (failure as { readonly says?: unknown } | null)?.says
  if (typeof says === "string") return says
  return failure instanceof Error ? failure.message : String(failure)
}

export const watchPictures = (
  pictures: Stream.Stream<Frame, unknown>,
  hand: { readonly draw: (frame: Extract<Frame, { readonly _tag: "frame" }>) => void; readonly say: (words: string) => void },
): Effect.Effect<void> =>
  Stream.runForEach(pictures, (got) => Effect.sync(() => got._tag === "frame" ? hand.draw(got) : hand.say(got.says))).pipe(
    Effect.catchCause((cause) => Effect.sync(() => {
      if (!Cause.hasInterruptsOnly(cause)) hand.say(`The picture stopped: ${sayOf(Cause.squash(cause))}`)
    })),
  )

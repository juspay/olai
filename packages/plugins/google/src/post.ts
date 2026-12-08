/**
 * ONE POST, as this plugin spends it — the whole of what the sign-in and the
 * tool calls need from the network.
 *
 * Taking it as an argument is what lets the unit tests drive every edge with no
 * socket; `./server.ts` passes {@link fetchPost}, the one place that knows a
 * socket is involved. The signal is the caller's: Effect aborts it
 * when the fiber making the call is interrupted, so a call cut by the plugin
 * stopping does not keep a request running with nobody to read its answer.
 *
 * EVERY REQUEST HAS A DEADLINE ({@link sent}): a socket nobody answers would
 * otherwise hold its caller for ever — the sign-in on its first arm with no
 * retry, and a tool call on one of the four places every other call waits for.
 * Past it the request is aborted. Thirty seconds, except a file's bytes (an
 * attachment or a Drive download, up to 50 MB), which have five minutes: a
 * slow line is still Google answering, and its caller says the file took too
 * long rather than that Google could not be reached.
 */

import { Duration, Effect } from "effect"

export interface Posted {
  readonly url: string
  /** `POST` unless said: every call but one, the attachment download, posts. */
  readonly method?: "POST" | "GET"
  readonly headers: Readonly<Record<string, string>>
  readonly body: string
}

export interface Answered {
  readonly status: number
  /** The answer's `Content-Type`, lower-cased, or `""`. */
  readonly type: string
  readonly body: string
}

export type Poster = (request: Posted, signal: AbortSignal) => Promise<Answered>

/** How long one request to Google may take, answer read, before it counts as not reached. */
export const DEADLINE = Duration.seconds(30)

/** How long a file's bytes, an attachment or a Drive download, may take to arrive. */
export const DOWNLOAD = Duration.minutes(5)

/** A request that got no whole answer: refused or broken off, or `late`, past its deadline. */
export class Unreached {
  readonly _tag = "Unreached"
  constructor(readonly reason: string, readonly late = false) {}
}

/** ONE REQUEST, BOUNDED: the answer, or {@link Unreached} once `within`
 *  passes, with the request aborted. The deadline runs on Effect's clock. */
export const sent = (post: Poster, request: Posted, within: Duration.Duration = DEADLINE): Effect.Effect<Answered, Unreached> =>
  Effect.tryPromise({
    try: (signal) => post(request, signal),
    catch: (error) => new Unreached(String(error)),
  }).pipe(Effect.timeoutOrElse({
    duration: within,
    orElse: () => Effect.fail(new Unreached(`no answer within ${Duration.toSeconds(within)} seconds`, true)),
  }))

/** THE PLATFORM'S OWN POST, and the only code of this plugin that knows what a
 *  `fetch` is. The signal is Effect's: interrupting the caller aborts it. */
export const fetchPost: Poster = async (request, signal) => {
  const method = request.method ?? "POST"
  const answer = await fetch(request.url, { method, headers: request.headers, ...(method === "GET" ? {} : { body: request.body }), signal })
  return { status: answer.status, type: (answer.headers.get("content-type") ?? "").toLowerCase(), body: await answer.text() }
}

/**
 * ONE POST, as this plugin spends it — the whole of what the sign-in and the
 * tool calls need from the network.
 *
 * Taking it as an argument is what lets the unit tests drive every edge with no
 * socket; `./server.ts` passes {@link fetchPost}, the one place that knows a
 * socket is involved. The signal is the caller's: Effect aborts it
 * when the fiber making the call is interrupted, so a call cut by the plugin
 * stopping does not keep a request running with nobody to read its answer.
 */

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

/** THE PLATFORM'S OWN POST, and the only code of this plugin that knows what a
 *  `fetch` is. The signal is Effect's: interrupting the caller aborts it. */
export const fetchPost: Poster = async (request, signal) => {
  const method = request.method ?? "POST"
  const answer = await fetch(request.url, { method, headers: request.headers, ...(method === "GET" ? {} : { body: request.body }), signal })
  return { status: answer.status, type: (answer.headers.get("content-type") ?? "").toLowerCase(), body: await answer.text() }
}

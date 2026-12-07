/**
 * ONE POST, as this plugin spends it — the whole of what the sign-in and the
 * tool calls need from the network.
 *
 * Taking it as an argument is what lets the unit tests drive every edge with no
 * socket; `./server.ts` passes the platform's own `fetch` and is the one line
 * that knows a socket is involved. The signal is the caller's: Effect aborts it
 * when the fiber making the call is interrupted, so a call cut by the plugin
 * stopping does not keep a request running with nobody to read its answer.
 */

export interface Posted {
  readonly url: string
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

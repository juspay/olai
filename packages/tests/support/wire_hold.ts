/**
 * ONE OWNER FOR HOLDING A TAB'S SOCKET, and the three things holding can mean.
 *
 * A step that holds what the server sends a tab is asking one of two
 * questions, and for a long time one phrase asked both:
 *
 *   - "this tab's UPDATES are late" — a slow link, a busy server: the answers
 *     the page is waiting for have not arrived, but the connection is fine. A
 *     hold of this kind must let the connection's own keep-alive through: the
 *     effect RPC `Pong`, and the answer to the tab's "are you there?" check (a
 *     `Request` whose tag ends in `system/live`, sent every
 *     {@link DEFAULT_HEARTBEAT_INTERVAL_MS} and given up on after
 *     {@link DEFAULT_HEARTBEAT_TIMEOUT_MS}, `@kolu/surface/heartbeat`). Held,
 *     the check fails, the tab drops the socket and dials again, and every call
 *     in flight is cut — which is a reconnect, not a late update. A scenario
 *     whose hold outlasted one check was asserting on a reconnect it never
 *     asked for, and a slow machine is exactly where a hold outlasts one.
 *   - "this tab's SOCKET has gone silent" — the half-open link a laptop sleep
 *     leaves behind. Everything is held, the keep-alive included, and the
 *     tab's watchdog is what the scenario is about.
 *
 * And a third shape, for a scenario about a moment rather than a step: the
 * hold that BEGINS at a request, the instant the tab asks a given question,
 * so that question's answer and everything after it waits. The caller supplies
 * the question (tag and payload); this module learns no plugin's wire.
 *
 * The judging is pure ({@link passesHold}, {@link WireHold}) and has its own
 * unit test (`wire_hold.test.ts`); {@link routeHold} is the one place it meets
 * Playwright. A scenario reaches its hold through {@link wireHoldOf}, keyed by
 * the world, so the state ends with the scenario that made it.
 */

import { DEFAULT_HEARTBEAT_INTERVAL_MS, DEFAULT_HEARTBEAT_TIMEOUT_MS } from "@kolu/surface/heartbeat";
import type { Page } from "playwright";

export { DEFAULT_HEARTBEAT_INTERVAL_MS, DEFAULT_HEARTBEAT_TIMEOUT_MS };

/** One line of the wire, as JSON: what this module reads of it and nothing
 *  more. A `Request` carries `id`, `tag` and `payload`; its answers carry
 *  `requestId`. */
export interface Frame {
  readonly _tag?: unknown;
  readonly id?: unknown;
  readonly tag?: unknown;
  readonly payload?: unknown;
  readonly requestId?: unknown;
}

/** What a hold is doing right now. */
export type Holding =
  /** Every frame passes. */
  | "nothing"
  /** Everything but the connection's keep-alive waits. */
  | "updates"
  /** Everything waits, keep-alive included. */
  | "everything";

/** The tab's "are you there?" check: `surface/system/live`, or a plugin's own
 *  `surface/<plugin>/system/live`. */
const LIVENESS_TAG = /(?:^|\/)system\/live$/;

export const isLivenessRequest = (frame: Frame): boolean =>
  frame._tag === "Request" && typeof frame.tag === "string" && LIVENESS_TAG.test(frame.tag);

/** Whether one frame from the server goes through a hold of UPDATES: the
 *  keep-alive's `Pong`, and an answer (Chunk or Exit) to a liveness request
 *  this socket sent. Anything else waits. */
export const passesHold = (frame: Frame, liveness: ReadonlySet<string>): boolean =>
  frame._tag === "Pong" ||
  ((frame._tag === "Chunk" || frame._tag === "Exit") && liveness.has(String(frame.requestId)));

/** The lines of one socket message. Several frames may share a message, and
 *  each is judged on its own. */
export const linesOf = (message: string | Buffer): ReadonlyArray<string> =>
  String(message).split("\n").filter((line) => line !== "");

/** The page end of one socket, as this module needs it. */
export interface PageEnd {
  send(line: string): void;
}

/** A question a caller wants the hold to begin at. */
export type Asks = (tag: string, payload: unknown) => boolean;

interface Socket {
  readonly end: PageEnd;
  readonly liveness: Set<string>;
  closed: boolean;
}

/** One liveness check this tab sent, in order, and whether its answer has
 *  reached the route (held or passed on). */
interface Check {
  readonly socket: Socket;
  readonly id: string;
  answered: boolean;
}

/** A moment a step can wait from: how many sockets and checks had been seen. */
export interface Mark {
  readonly sockets: number;
  readonly checks: number;
}

export class WireHold {
  #holding: Holding = "nothing";
  #asks: { readonly asks: Asks; readonly holding: Exclude<Holding, "nothing"> } | undefined;
  readonly #queue: Array<{ readonly socket: Socket; readonly line: string }> = [];
  readonly #sockets: Array<Socket> = [];
  readonly #checks: Array<Check> = [];
  readonly #waiters = new Set<() => void>();

  get holding(): Holding {
    return this.#holding;
  }

  /** How many frames are waiting for release. */
  get queued(): number {
    return this.#queue.length;
  }

  /** Begin holding, now. */
  hold(what: Exclude<Holding, "nothing">): void {
    this.#holding = what;
    this.#asks = undefined;
  }

  /** Begin holding `what` at the first request the tab sends that `asks`
   *  accepts — that request's answers are held with everything after it. */
  holdFrom(asks: Asks, what: Exclude<Holding, "nothing">): void {
    this.#asks = { asks, holding: what };
  }

  /** Stop holding, and send what was held in the order it arrived. A frame
   *  owed to a socket that has since closed is dropped: the page that would
   *  have read it has a newer socket, and the server answers that one. */
  release(): void {
    this.#holding = "nothing";
    this.#asks = undefined;
    for (const { socket, line } of this.#queue.splice(0)) {
      if (!socket.closed) socket.end.send(`${line}\n`);
    }
  }

  /** A socket opened. The returned handle is what its traffic is told to. */
  opened(end: PageEnd): Socket {
    const socket: Socket = { end, liveness: new Set(), closed: false };
    this.#sockets.push(socket);
    this.#changed();
    return socket;
  }

  closed(socket: Socket): void {
    socket.closed = true;
    this.#changed();
  }

  /** The page sent `message`. Nothing the page sends is held; this only
   *  learns which requests are liveness checks, and arms a hold that begins
   *  at a request. */
  fromPage(socket: Socket, message: string | Buffer): void {
    for (const line of linesOf(message)) {
      const frame = JSON.parse(line) as Frame;
      if (frame._tag !== "Request") continue;
      if (isLivenessRequest(frame)) {
        const id = String(frame.id);
        socket.liveness.add(id);
        this.#checks.push({ socket, id, answered: false });
        this.#changed();
      } else if (this.#asks !== undefined && typeof frame.tag === "string" && this.#asks.asks(frame.tag, frame.payload)) {
        this.hold(this.#asks.holding);
      }
    }
  }

  /** The server sent `message` to `socket`: pass each line on, or queue it. */
  fromServer(socket: Socket, message: string | Buffer): void {
    for (const line of linesOf(message)) {
      const frame = JSON.parse(line) as Frame;
      const live = passesHold(frame, socket.liveness);
      if (live) {
        const check = this.#checks.find((one) => one.socket === socket && one.id === String(frame.requestId));
        if (check !== undefined) check.answered = true;
        if (frame._tag === "Exit") socket.liveness.delete(String(frame.requestId));
      }
      const waits = this.#holding === "everything" || (this.#holding === "updates" && !live);
      if (waits) this.#queue.push({ socket, line });
      else socket.end.send(`${line}\n`);
      if (live) this.#changed();
    }
  }

  /** Where things stand: a moment to wait from. */
  mark(): Mark {
    return { sockets: this.#sockets.length, checks: this.#checks.length };
  }

  /** Whether the tab sent a liveness check after `since`, and its answer has
   *  reached the route. */
  checkAnsweredSince(since: Mark): boolean {
    return this.#checks.slice(since.checks).some((one) => one.answered);
  }

  /** Whether the tab sent a liveness check after `since` at all. */
  checkSentSince(since: Mark): boolean {
    return this.#checks.length > since.checks;
  }

  /** Whether the tab opened a socket after `since`. */
  openedSince(since: Mark): boolean {
    return this.#sockets.length > since.sockets;
  }

  /** Resolve once `check` holds, re-asked at every socket and liveness event
   *  this hold sees; fail after `timeout` saying what was waited for. */
  until(check: () => boolean, describe: string, timeout: number): Promise<void> {
    if (check()) return Promise.resolve();
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    const waiter = (): void => {
      if (!check()) return;
      clearTimeout(timer);
      this.#waiters.delete(waiter);
      resolve();
    };
    const timer = setTimeout(() => {
      this.#waiters.delete(waiter);
      reject(new Error(`timed out after ${timeout}ms waiting until ${describe}`));
    }, timeout);
    this.#waiters.add(waiter);
    return promise;
  }

  #changed(): void {
    for (const waiter of [...this.#waiters]) waiter();
  }
}

/** Route `page`'s `/rpc/ws` through `hold`. The match is by PATHNAME: a
 *  redial echoes the server identity as `?pid=…`, and a hold must not let the
 *  redial escape it.
 *
 *  Both close handlers forward as Playwright's defaults do; they are installed
 *  only so the hold knows which sockets are gone. */
export const routeHold = (page: Page, hold: WireHold): Promise<void> =>
  page.routeWebSocket((url) => url.pathname === "/rpc/ws", (client) => {
    const server = client.connectToServer();
    const socket = hold.opened({ send: (line) => client.send(line) });
    client.onMessage((message) => {
      hold.fromPage(socket, message);
      server.send(message);
    });
    server.onMessage((message) => hold.fromServer(socket, message));
    client.onClose((code, reason) => {
      hold.closed(socket);
      void server.close({ code, reason });
    });
    server.onClose((code, reason) => {
      hold.closed(socket);
      void client.close({ code, reason });
    });
  });

const holds = new WeakMap<object, WireHold>();

/** The scenario's hold, if one was routed. */
export const wireHoldOf = (world: object): WireHold | undefined => holds.get(world);

/** Route the world's current page through a new hold, for the rest of the
 *  scenario. Called before the page dials, so its first socket is held too. */
export const routeWireHold = async (world: object, page: Page): Promise<WireHold> => {
  const hold = new WireHold();
  holds.set(world, hold);
  await routeHold(page, hold);
  return hold;
};

/**
 * THE OWNER OF HOLDING A TAB'S UPDATES, and the things holding can mean.
 *
 * Other step files route this socket for questions of their own (a throttled
 * link, a socket that blinks, one feature's held page answers); none of them
 * holds everything, so none starves the connection check. This module is the
 * one that holds, and it says which of these a scenario means:
 *
 *   - "this tab's UPDATES are late" — a slow link, a busy server: the answers
 *     the page is waiting for have not arrived, but the connection is fine. A
 *     hold of this kind must let the connection's own keep-alive through: the
 *     effect RPC `Pong`, and the answer to the tab's "are you there?" check (a
 *     `Request` whose tag ends in `system/live`, sent every
 *     {@link DEFAULT_HEARTBEAT_INTERVAL_MS} and given up on after
 *     {@link DEFAULT_HEARTBEAT_TIMEOUT_MS}, `@kolu/surface/heartbeat`). Held,
 *     the check goes unanswered and the tab starts its second-connection test
 *     — which is a tab doubting its connection, not a late update.
 *   - "this tab's SOCKET has gone silent" — the half-open link a laptop sleep
 *     leaves behind. Everything on the sockets open at that moment is held,
 *     the keep-alive included. A socket the tab opens afterwards answers: the
 *     tab's check tries a second connection, and replaces the first only when
 *     the second is answered while the first stays silent (`@kolu/surface`'s
 *     `trySecondConnection`).
 *   - "the answer to ONE QUESTION is late" — the answers to the requests a
 *     caller's predicate accepts (tag and payload) wait, by request id, and
 *     every other frame arrives when it does. The caller supplies the
 *     question; this module learns no plugin's wire.
 *   - "a request NEVER REACHED THE SERVER" — the next request a predicate
 *     accepts is kept from the server: the page sent it and the server never
 *     hears of it.
 *
 * The judging is pure ({@link passesHold}, {@link WireHold}) and has its own
 * unit test (`wire_hold.test.ts`); {@link routeHold} is the one place it meets
 * Playwright. A scenario reaches its hold through {@link wireHoldOf}, keyed by
 * the world, so the state ends with the scenario that made it.
 */

// The framework's defaults, which are the tab's own timing because the wire
// (`@olai/web`'s `client/wire.ts`) passes none. If the wire ever tunes its
// heartbeat, the clock steps must take the numbers from there instead.
import { DEFAULT_HEARTBEAT_INTERVAL_MS, DEFAULT_HEARTBEAT_TIMEOUT_MS } from "@kolu/surface/heartbeat";
import type { Page } from "playwright";

export { DEFAULT_HEARTBEAT_INTERVAL_MS, DEFAULT_HEARTBEAT_TIMEOUT_MS };

/** One line of the wire, as JSON: what this module reads of it and nothing
 *  more. A `Request` carries `id`, `tag` and `payload`; its answers carry
 *  `requestId`. */
interface Frame {
  readonly _tag?: unknown;
  readonly id?: unknown;
  readonly tag?: unknown;
  readonly payload?: unknown;
  readonly requestId?: unknown;
}

/** What a hold is doing right now. */
type Holding =
  /** Every frame passes. */
  | "nothing"
  /** Everything but the connection's keep-alive waits. */
  | "updates"
  /** Everything waits, keep-alive included. */
  | "everything";

/** The tab's "are you there?" check: `surface/system/live`, or a plugin's own
 *  `surface/<plugin>/system/live`. */
const LIVENESS_TAG = /(?:^|\/)system\/live$/;

const isLivenessRequest = (frame: Frame): boolean =>
  frame._tag === "Request" && typeof frame.tag === "string" && LIVENESS_TAG.test(frame.tag);

/** Whether one frame from the server goes through a hold of UPDATES: the
 *  keep-alive's `Pong`, and an answer (Chunk or Exit) to a liveness request
 *  this socket sent. Anything else waits. */
export const passesHold = (frame: Frame, liveness: ReadonlySet<string>): boolean =>
  frame._tag === "Pong" ||
  ((frame._tag === "Chunk" || frame._tag === "Exit") && liveness.has(String(frame.requestId)));

/** The lines of one socket message. Several frames may share a message, and
 *  each is judged on its own. */
const linesOf = (message: string | Buffer): ReadonlyArray<string> =>
  String(message).split("\n").filter((line) => line !== "");

/** The page end of one socket, as this module needs it. */
interface PageEnd {
  send(line: string): void;
}

/** A question a caller names: a request's tag and payload. */
type Asks = (tag: string, payload: unknown) => boolean;

interface Socket {
  readonly end: PageEnd;
  readonly liveness: Set<string>;
  /** Requests on this socket whose answers wait for the release. */
  readonly asked: Set<string>;
  closed: boolean;
  /** Where in this hold's order of opens and closes it opened, and closed. */
  readonly openedAt: number;
  closedAt?: number;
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
  /** How many opens and closes had been seen. */
  readonly order: number;
}

export class WireHold {
  #holding: Holding = "nothing";
  /** The sockets a hold of EVERYTHING fell on: the ones open when it began. A
   *  socket the tab opens afterwards answers, which is what tells a tab its
   *  silent socket is dead rather than the server slow. */
  readonly #silent = new Set<Socket>();
  /** Counts opens and closes, so a close can be placed before or after an open. */
  #order = 0;
  /** The question whose answers wait, until the release. */
  #asks: Asks | undefined;
  /** The next request kept from the server; spent once it is. */
  #keep: Asks | undefined;
  readonly #queue: Array<{ readonly socket: Socket; readonly line: string }> = [];
  readonly #sockets: Array<Socket> = [];
  readonly #checks: Array<Check> = [];
  readonly #waiters = new Set<() => void>();

  /** Whether a request {@link keepNext} named is still to come. */
  get keeping(): boolean {
    return this.#keep !== undefined;
  }

  /** Whether the tab has asked a question whose answers are held. */
  get asked(): boolean {
    return this.#sockets.some((socket) => socket.asked.size > 0);
  }



  /** Begin holding, now. */
  hold(what: Exclude<Holding, "nothing">): void {
    this.#holding = what;
    this.#silent.clear();
    if (what === "everything") for (const socket of this.#sockets) if (!socket.closed) this.#silent.add(socket);
  }

  /** Hold the answers to every request the tab sends from now on that `asks`
   *  accepts, by request id, until the release. Nothing else waits. */
  holdAnswersTo(asks: Asks): void {
    this.#asks = asks;
  }

  /** Keep the next request the tab sends that `asks` accepts from the server:
   *  it never arrives there. Spent on that one request. */
  keepNext(asks: Asks): void {
    this.#keep = asks;
  }

  /** Stop holding, and send what was held in the order it arrived. A frame
   *  owed to a socket that has since closed is dropped: the page that would
   *  have read it has a newer socket, and the server answers that one. */
  release(): void {
    this.#holding = "nothing";
    this.#silent.clear();
    this.#asks = undefined;
    for (const socket of this.#sockets) socket.asked.clear();
    for (const { socket, line } of this.#queue.splice(0)) {
      if (!socket.closed) socket.end.send(`${line}\n`);
    }
  }

  /** A socket opened. The returned handle is what its traffic is told to. */
  opened(end: PageEnd): Socket {
    const socket: Socket = { end, liveness: new Set(), asked: new Set(), closed: false, openedAt: this.#order++ };
    this.#sockets.push(socket);
    this.#changed();
    return socket;
  }

  closed(socket: Socket): void {
    socket.closed = true;
    socket.closedAt = this.#order++;
    this.#changed();
  }

  /** The page sent `message`; answers what goes on to the server. This
   *  learns which requests are liveness checks and which are asked about, and
   *  keeps from the server the one request {@link keepNext} names. A message
   *  with nothing kept goes on exactly as it came. */
  fromPage(socket: Socket, message: string | Buffer): string | Buffer {
    let kept = false;
    const onward: Array<string> = [];
    for (const line of linesOf(message)) {
      const frame = JSON.parse(line) as Frame;
      const tag = frame._tag === "Request" && typeof frame.tag === "string" ? frame.tag : undefined;
      if (tag !== undefined && this.#keep?.(tag, frame.payload) === true) {
        this.#keep = undefined;
        kept = true;
        this.#changed();
        continue;
      }
      onward.push(line);
      if (tag === undefined) continue;
      if (isLivenessRequest(frame)) {
        const id = String(frame.id);
        socket.liveness.add(id);
        this.#checks.push({ socket, id, answered: false });
        this.#changed();
      } else if (this.#asks?.(tag, frame.payload) === true) {
        socket.asked.add(String(frame.id));
        this.#changed();
      }
    }
    return kept ? onward.map((line) => `${line}\n`).join("") : message;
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
      const asked = (frame._tag === "Chunk" || frame._tag === "Exit") && socket.asked.has(String(frame.requestId));
      const waits = asked || this.#silent.has(socket) || (this.#holding === "updates" && !live);
      if (waits) this.#queue.push({ socket, line });
      else socket.end.send(`${line}\n`);
      if (live) this.#changed();
    }
  }

  /** Where things stand: a moment to wait from. */
  mark(): Mark {
    return { sockets: this.#sockets.length, checks: this.#checks.length, order: this.#order };
  }

  /** Whether the tab sent a liveness check after `since`, and its answer has
   *  reached the route. */
  checkAnsweredSince(since: Mark): boolean {
    return this.#checks.slice(since.checks).some((one) => one.answered);
  }


  /** Whether a socket that was open at `since` has closed after it, and the
   *  tab has opened another after that close: the socket was replaced. A
   *  second connection opened beside the first replaces nothing. */
  replacedSince(since: Mark): boolean {
    return this.#sockets.slice(0, since.sockets).some((old) =>
      old.closedAt !== undefined && old.closedAt >= since.order &&
      this.#sockets.some((next) => next.openedAt > old.closedAt!));
  }

  /** Whether the tab opened a socket after `since`. */
  openedSince(since: Mark): boolean {
    return this.#sockets.length > since.sockets;
  }

  /** Resolve once `check` holds, re-asked at every socket, liveness, asked
   *  and kept request event this hold sees; fail after `timeout` saying what was waited for. */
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
const routeHold = (page: Page, hold: WireHold): Promise<void> =>
  page.routeWebSocket((url) => url.pathname === "/rpc/ws", (client) => {
    const server = client.connectToServer();
    const socket = hold.opened({ send: (line) => client.send(line) });
    client.onMessage((message) => {
      const onward = hold.fromPage(socket, message);
      if (onward.length > 0) server.send(onward);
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

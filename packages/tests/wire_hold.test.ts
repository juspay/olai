/**
 * WHICH FRAMES A HOLD LETS THROUGH, judged without a browser.
 *
 * A hold of a tab's UPDATES must not starve its connection check: held, the
 * check fails, the tab reconnects, and every call in flight is cut — a
 * scenario about a late answer turns into one about a reconnect
 * (`support/wire_hold.ts`). These pin the judgement and the release.
 */

import { expect, test } from "bun:test";

import { passesHold, WireHold } from "./support/wire_hold.ts";

const line = (frame: object): string => JSON.stringify(frame);

/** A page end that records what reached it. */
const pageEnd = () => {
  const got: Array<string> = [];
  return { got, send: (text: string) => got.push(text) };
};

test("a Pong passes a hold of updates", () => {
  expect(passesHold({ _tag: "Pong" }, new Set())).toBe(true);
});

test("the answer to a liveness request passes, the root's and a plugin's", () => {
  const hold = new WireHold();
  const end = pageEnd();
  const socket = hold.opened(end);
  hold.fromPage(socket, [
    line({ _tag: "Request", id: "7", tag: "surface/system/live", payload: {} }),
    line({ _tag: "Request", id: "8", tag: "surface/chat/system/live", payload: {} }),
  ].join("\n"));
  hold.hold("updates");
  hold.fromServer(socket, line({ _tag: "Exit", requestId: "7", exit: {} }));
  hold.fromServer(socket, line({ _tag: "Chunk", requestId: "8", values: [] }));
  hold.fromServer(socket, line({ _tag: "Exit", requestId: "8", exit: {} }));
  expect(end.got.map((one) => JSON.parse(one).requestId)).toEqual(["7", "8", "8"]);
  expect(hold.queued).toBe(0);
});

test("any other Chunk or Exit is held", () => {
  const hold = new WireHold();
  const end = pageEnd();
  const socket = hold.opened(end);
  hold.fromPage(socket, line({ _tag: "Request", id: "3", tag: "surface/outlines/edit", payload: {} }));
  hold.hold("updates");
  hold.fromServer(socket, line({ _tag: "Chunk", requestId: "3", values: [] }));
  hold.fromServer(socket, line({ _tag: "Exit", requestId: "3", exit: {} }));
  // Same id, but asked on ANOTHER socket: a liveness answer is this socket's own.
  const other = hold.opened(pageEnd());
  hold.fromPage(other, line({ _tag: "Request", id: "4", tag: "surface/system/live", payload: {} }));
  hold.fromServer(socket, line({ _tag: "Exit", requestId: "4", exit: {} }));
  expect(end.got).toEqual([]);
  expect(hold.queued).toBe(3);
});

test("a message of several lines is judged line by line", () => {
  const hold = new WireHold();
  const end = pageEnd();
  const socket = hold.opened(end);
  hold.fromPage(socket, line({ _tag: "Request", id: "1", tag: "surface/system/live", payload: {} }));
  hold.hold("updates");
  hold.fromServer(socket, [
    line({ _tag: "Chunk", requestId: "9", values: ["held"] }),
    line({ _tag: "Pong" }),
    line({ _tag: "Exit", requestId: "1", exit: {} }),
    "",
  ].join("\n"));
  expect(end.got.map((one) => JSON.parse(one)._tag)).toEqual(["Pong", "Exit"]);
  expect(hold.queued).toBe(1);
});

test("a silent socket holds the keep-alive too", () => {
  const hold = new WireHold();
  const end = pageEnd();
  const socket = hold.opened(end);
  hold.fromPage(socket, line({ _tag: "Request", id: "1", tag: "surface/system/live", payload: {} }));
  hold.hold("everything");
  hold.fromServer(socket, line({ _tag: "Pong" }));
  hold.fromServer(socket, line({ _tag: "Exit", requestId: "1", exit: {} }));
  expect(end.got).toEqual([]);
  // ...and the check still counts as answered at the route: what the page
  // does with silence is the page's.
  expect(hold.checkAnsweredSince({ sockets: 0, checks: 0 })).toBe(true);
});

test("release keeps arrival order and drops what a closed socket was owed", () => {
  const hold = new WireHold();
  const first = pageEnd();
  const second = pageEnd();
  const a = hold.opened(first);
  hold.hold("everything");
  hold.fromServer(a, line({ _tag: "Chunk", requestId: "1", values: [1] }));
  const b = hold.opened(second);
  hold.fromServer(b, line({ _tag: "Chunk", requestId: "2", values: [2] }));
  hold.fromServer(a, line({ _tag: "Chunk", requestId: "1", values: [3] }));
  hold.fromServer(b, line({ _tag: "Exit", requestId: "2", exit: {} }));
  hold.closed(a);
  hold.release();
  expect(first.got).toEqual([]);
  expect(second.got.map((one) => JSON.parse(one)._tag)).toEqual(["Chunk", "Exit"]);
  hold.fromServer(b, line({ _tag: "Chunk", requestId: "5", values: [] }));
  expect(second.got.length).toBe(3);
});

test("a hold that begins at a request holds that request's answer and what follows", () => {
  const hold = new WireHold();
  const end = pageEnd();
  const socket = hold.opened(end);
  hold.holdFrom(
    (tag, payload) =>
      tag === "surface/chat/state/get" && typeof payload === "object" && payload !== null &&
      "node" in payload && payload.node === "install",
    "updates",
  );
  hold.fromPage(socket, line({ _tag: "Request", id: "1", tag: "surface/chat/state/get", payload: { session: "s" } }));
  hold.fromServer(socket, line({ _tag: "Chunk", requestId: "1", values: [] }));
  expect(end.got.length).toBe(1);
  hold.fromPage(socket, line({ _tag: "Request", id: "2", tag: "surface/chat/state/get", payload: { node: "install" } }));
  hold.fromServer(socket, line({ _tag: "Chunk", requestId: "1", values: [] }));
  hold.fromServer(socket, line({ _tag: "Chunk", requestId: "2", values: [] }));
  expect(end.got.length).toBe(1);
  expect(hold.queued).toBe(2);
  hold.release();
  expect(end.got.length).toBe(3);
});

test("a wait resolves on the event it waits for", async () => {
  const hold = new WireHold();
  const since = hold.mark();
  const opened = hold.until(() => hold.openedSince(since), "a socket opened", 1_000);
  hold.opened(pageEnd());
  await opened;
  await expect(hold.until(() => hold.checkSentSince(since), "a check was sent", 10)).rejects.toThrow(
    "timed out after 10ms waiting until a check was sent",
  );
});

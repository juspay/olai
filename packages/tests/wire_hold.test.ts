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
  // ...and nothing was kept back for the release.
  hold.release();
  expect(end.got).toHaveLength(3);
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
  hold.release();
  expect(end.got.map((one) => JSON.parse(one).requestId)).toEqual(["3", "3", "4"]);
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
  hold.release();
  expect(end.got.map((one) => JSON.parse(one)._tag)).toEqual(["Pong", "Exit", "Chunk"]);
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
  expect(hold.checkAnsweredSince({ sockets: 0, checks: 0, order: 0 })).toBe(true);
});

test("release keeps arrival order and drops what a closed socket was owed", () => {
  const hold = new WireHold();
  const first = pageEnd();
  const second = pageEnd();
  const a = hold.opened(first);
  const b = hold.opened(second);
  hold.hold("everything");
  hold.fromServer(a, line({ _tag: "Chunk", requestId: "1", values: [1] }));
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

test("a socket the tab opens while another is silent answers", () => {
  const hold = new WireHold();
  const first = pageEnd();
  const second = pageEnd();
  const a = hold.opened(first);
  hold.hold("everything");
  const b = hold.opened(second);
  hold.fromServer(a, line({ _tag: "Pong" }));
  hold.fromServer(b, line({ _tag: "Pong" }));
  expect(first.got).toEqual([]);
  expect(second.got.length).toBe(1);
});

test("a socket is replaced once it has closed and the tab has opened another after that", () => {
  const hold = new WireHold();
  const a = hold.opened(pageEnd());
  const since = hold.mark();
  // A second connection beside the first replaces nothing, open or closed.
  const b = hold.opened(pageEnd());
  expect(hold.replacedSince(since)).toBe(false);
  hold.closed(b);
  expect(hold.replacedSince(since)).toBe(false);
  hold.closed(a);
  expect(hold.replacedSince(since)).toBe(false);
  hold.opened(pageEnd());
  expect(hold.replacedSince(since)).toBe(true);
});

test("only the answers to an asked request are held, and every other frame arrives when it does", () => {
  const hold = new WireHold();
  const end = pageEnd();
  const socket = hold.opened(end);
  hold.holdAnswersTo(
    (tag, payload) =>
      tag === "surface/chat/state/get" && typeof payload === "object" && payload !== null &&
      "node" in payload && payload.node === "install",
  );
  hold.fromPage(socket, [
    line({ _tag: "Request", id: "1", tag: "surface/chat/state/get", payload: { session: "s" } }),
    line({ _tag: "Request", id: "2", tag: "surface/chat/state/get", payload: { node: "install" } }),
  ].join("\n"));
  hold.fromServer(socket, line({ _tag: "Chunk", requestId: "2", values: ["held"] }));
  hold.fromServer(socket, line({ _tag: "Chunk", requestId: "1", values: ["passes"] }));
  hold.fromServer(socket, line({ _tag: "Exit", requestId: "2", exit: {} }));
  hold.fromServer(socket, line({ _tag: "Pong" }));
  expect(end.got.map((one) => JSON.parse(one)._tag)).toEqual(["Chunk", "Pong"]);
  hold.release();
  expect(end.got.map((one) => JSON.parse(one).requestId)).toEqual(["1", undefined, "2", "2"]);
});

test("the next request a predicate accepts is kept from the server, and only that one", () => {
  const hold = new WireHold();
  const socket = hold.opened(pageEnd());
  const save = line({ _tag: "Request", id: "5", tag: "surface/outlines/edit/apply", payload: { verb: "add" } });
  const other = line({ _tag: "Request", id: "6", tag: "surface/outlines/page/get", payload: {} });
  hold.keepNext((tag) => tag.endsWith("/edit/apply"));
  // Nothing the predicate accepts: the message goes as it came.
  const first = `${other}\n`;
  expect(hold.fromPage(socket, first)).toBe(first);
  expect(hold.keeping).toBe(true);
  // The save is kept; the frame beside it in the same message still goes.
  expect(hold.fromPage(socket, `${save}\n${other}\n`)).toBe(`${other}\n`);
  expect(hold.keeping).toBe(false);
  // The same save made again on the next socket reaches the server.
  const next = hold.opened(pageEnd());
  expect(hold.fromPage(next, `${save}\n`)).toBe(`${save}\n`);
});

test("a wait resolves on the event it waits for", async () => {
  const hold = new WireHold();
  const since = hold.mark();
  const opened = hold.until(() => hold.openedSince(since), "a socket opened", 1_000);
  hold.opened(pageEnd());
  await opened;
  await expect(hold.until(() => hold.checkAnsweredSince(since), "a check was answered", 10)).rejects.toThrow(
    "timed out after 10ms waiting until a check was answered",
  );
});

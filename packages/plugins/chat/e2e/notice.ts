/**
 * OLAI'S NOTE UNDER A MESSAGE, AS THE STEPS READ IT — folded to one line under
 * the message it rode with (`../src/browser/chat/Notice.tsx`), and its words
 * on the page only while somebody has opened it.
 *
 * Every step that reads the note, presses its line or asks where it stands
 * comes here, whichever host draws the message (a fold, a page, the
 * **Say to a chat** box), so "what olai told the agent" is read one way and a
 * step that opened the line shuts it again before it hands the page back.
 */

import assert from "node:assert/strict";
import { HYDRATION_TIMEOUT, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { Box, OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import { TESTID } from "../src/testids.ts";
import { CHAT_MINE, CHAT_NOTICE, CHAT_NOTICE_SAID } from "./selectors.ts";

export const lineOf = (message: Locator): Locator => message.locator(CHAT_NOTICE);
export const noteOf = (message: Locator): Locator => message.locator(CHAT_NOTICE_SAID);

/** WHAT OLAI TOLD THE AGENT under this message, read as a reader reads it:
 *  the line scrolled into view where its own pane has scrolled it away, opened
 *  when it is shut, the note's words read, the line shut again if it was
 *  opened here, and the pane put back where it was — at its end, following
 *  again, if that is where it stood. */
export const readNote = async (world: OlaiWorld, message: Locator): Promise<string> => {
  const line = lineOf(message);
  await line.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  const was = await line.evaluate((element) => {
    let scroller = element.parentElement;
    while (scroller !== null && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const top = scroller?.scrollTop ?? null;
    // The middle of its pane, clear of whatever the pane pins at its top or
    // foot; the pane is put back afterwards.
    element.scrollIntoView({ block: "center" });
    return top;
  });
  await world.waitForFrame();
  const opening = await line.getAttribute("aria-expanded") !== "true";
  if (opening) await world.press(line);
  const note = noteOf(message);
  await note.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const words = await note.innerText();
  if (opening) {
    await world.press(line);
    await note.waitFor({ state: "detached", timeout: POLL_TIMEOUT });
  }
  if (was !== null) {
    await line.evaluate((element, top) => {
      let scroller = element.parentElement;
      while (scroller !== null && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
      if (scroller !== null) scroller.scrollTop = top;
    }, was);
    await world.waitForFrame();
  }
  return words;
};

/** The line's own words: what it draws, less the mark a reader is not read. */
const lineWords = (line: Locator): Promise<string> => line.evaluate((element) =>
  [...element.childNodes]
    .filter((node) => !(node instanceof Element && node.getAttribute("aria-hidden") === "true"))
    .map((node) => node.textContent ?? "").join("").trim());

/** SAYS ITS WORDS AND IS SHUT: the line's words, `aria-expanded` false, and
 *  no word of the note on the message. */
export const lineSaysAndIsClosed = async (message: Locator, words: string): Promise<void> => {
  const line = lineOf(message);
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.equal(await lineWords(line), words, "olai's line says something else");
  assert.equal(await line.getAttribute("aria-expanded"), "false", "olai's line says it is open");
  assert.equal(await noteOf(message).count(), 0, "olai's note is drawn while its line is shut");
  assert.equal(await message.getByText("[olai] ", { exact: false }).count(), 0, "olai's words are on the message while its line is shut");
};

/** UNDER THE MESSAGE AND ABOVE THE ANSWER, by place. */
export const lineStandsUnder = async (world: OlaiWorld, message: Locator, answer: Locator): Promise<void> => {
  await answer.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const [bubble, line, after] = await Promise.all([
    world.box(message.locator(CHAT_MINE).first(), "the message"),
    world.box(lineOf(message), "olai's line"),
    world.box(answer, "the agent's answer"),
  ]);
  assert.ok(line.y >= bubble.y + bubble.height - 1, `olai's line is above the message (message ${bubble.y}+${bubble.height}, line ${line.y})`);
  assert.ok(line.y + line.height <= after.y + 1, `olai's line is below the agent's answer (line ${line.y}+${line.height}, answer ${after.y})`);
};

/** OPEN, DIRECTLY UNDER THE LINE: the note's paragraphs, each one olai's, and
 *  above the answer after the message when there is one. Hands back the
 *  note's words. */
export const noteStandsOpen = async (world: OlaiWorld, message: Locator, answer: Locator | null, lines: number): Promise<string> => {
  const line = lineOf(message);
  await world.waitUntil(async () => await line.getAttribute("aria-expanded") === "true", "olai's line to say it is open");
  const note = noteOf(message);
  const [lineBox, noteBox] = await Promise.all([world.box(line, "olai's line"), world.box(note, "olai's note")]);
  assert.ok(noteBox.y >= lineBox.y + lineBox.height - 1 && noteBox.y <= lineBox.y + lineBox.height + 8,
    `olai's note is not directly under its line (line ${lineBox.y}+${lineBox.height}, note ${noteBox.y})`);
  if (answer !== null && await answer.count() > 0) {
    const after = await world.box(answer, "the agent's answer");
    assert.ok(noteBox.y + noteBox.height <= after.y + 1, `olai's note runs into the agent's answer (note ${noteBox.y}+${noteBox.height}, answer ${after.y})`);
  }
  const said = (await note.innerText()).split("\n").filter((one) => one.trim() !== "");
  assert.equal(said.length, lines, `olai's note is ${said.length} paragraph(s): ${JSON.stringify(said)}`);
  assert.ok(said.every((one) => one.startsWith("[olai] ")), `olai's note has words that are not olai's: ${JSON.stringify(said)}`);
  return said.join("\n");
};

export const noteFoldedAgain = async (world: OlaiWorld, message: Locator): Promise<void> => {
  await world.waitUntil(async () => await lineOf(message).getAttribute("aria-expanded") === "false", "olai's line to say it is shut");
  await noteOf(message).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
};

/** WHERE THE LINE WAS before and after a press, per scenario. */
const pressedAt = new WeakMap<OlaiWorld, { readonly before: Box; readonly after: Box }>();

/** A PRESS ON THE LINE, at the middle of where it stands, and only once the
 *  line is the topmost thing there: what is there instead is named, as a grip
 *  press names it. No scroll to bring it into view, which would move it, and
 *  no wait for it to come clear. Where it stood just before and two frames
 *  after — the frames a follower takes to move a row that grew — is kept for
 *  {@link lineStayed}. */
export const pressLine = async (world: OlaiWorld, message: Locator): Promise<void> => {
  const line = lineOf(message);
  const before = await world.box(line, "olai's line");
  const x = before.x + before.width / 2, y = before.y + before.height / 2;
  const there = await world.topmostTestidAt(x, y);
  assert.equal(there, TESTID.chatNotice, `olai's line is under "${there}" at its middle, so a press there would not reach it`);
  await world.page.mouse.click(x, y);
  await world.waitForFrame();
  await world.waitForFrame();
  pressedAt.set(world, { before, after: await world.box(line, "olai's line") });
};

export const lineStayed = (world: OlaiWorld): void => {
  const at = pressedAt.get(world);
  assert.ok(at !== undefined, "olai's line was not pressed in this scenario");
  const { before, after } = at;
  assert.ok(Math.abs(before.x - after.x) <= 0.5 && Math.abs(before.y - after.y) <= 0.5 && Math.abs(before.height - after.height) <= 0.5,
    `olai's line moved when it was pressed: ${JSON.stringify(at)}`);
};

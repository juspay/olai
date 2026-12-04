/**
 * WHAT A NOTE CARRYING A RETIRED KEY NEEDS AND NOBODY ELSE DOES.
 *
 * `chat-opens` is a key olai has no meaning for, and the promise about it is
 * the bytes: every write olai makes to a note's front matter carries the line
 * through untouched (`a_note_keeps_its_chat_opens_line.feature`). The line
 * itself is read back by `./chats_list_steps.ts`'s *still carries the line*,
 * and what is added here is the two things that feature needs and no other
 * does — the stand-in row the one-time move hands over, and the proof that a
 * fresh start really rewrote the block it left the line in.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

/**
 * THE ROW THE ONE-TIME MOVE IS ABOUT — a chat whose TITLE is an address
 * standing in for a note, carrying the tie (`../../src/server/move.ts`).
 *
 * Written as an outline of its own, named for the row, so a scenario adds one
 * to the corpus it was already given rather than editing a file other
 * scenarios read. The move runs once per activation, on the first reading of
 * the directory, so a scenario writes this and then restarts the server it
 * owns.
 */
Given(
  "the vault holds the stand-in chat row {string} titled {string} tied to {string}",
  function (this: OlaiWorld, id: string, title: string, tie: string) {
    this.writeServed(
      `${id}.olai`,
      `${JSON.stringify({ id, ord: "a0", title, custom: { "chat-agent-session": tie } })}\n`,
    );
  },
);

/** The tie each note held when a scenario last looked, by note. */
const remembered = new Map<string, string>();

/** ...which is read off the bytes, the way everything about this key is. */
const tieIn = (world: OlaiWorld, note: string): string => {
  const text = fs.readFileSync(path.join(world.scratch(), note), "utf8");
  const line = text.split("\n").find((one) => one.startsWith("chat-agent-session:"));
  return line === undefined ? "" : line.slice("chat-agent-session:".length).trim();
};

When("I remember the tie of the note {string}", function (this: OlaiWorld, note: string) {
  const tie = tieIn(this, note);
  assert.ok(tie.includes(":"), `${note} names no conversation to remember`);
  remembered.set(note, tie);
});

/**
 * THE TIE IS A DIFFERENT CONVERSATION NOW — which is what makes a fresh start
 * a WRITE of the note's front matter rather than a gesture that touched
 * nothing, and so what makes the line beside it worth reading back.
 */
Then("the note {string} names a different conversation", async function (this: OlaiWorld, note: string) {
  const was = remembered.get(note);
  assert.ok(was !== undefined, `nothing remembered the tie of ${note}`);
  await this.waitUntil(async () => {
    const tie = tieIn(this, note);
    return tie.includes(":") && tie !== was;
  }, `${note} to name a conversation other than ${was}`);
});

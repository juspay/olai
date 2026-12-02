/**
 * WHO THIS ENGINE IS, AND HOW A PERSON GETS IT — spelled once, spent once.
 *
 * {@link ./server.ts}'s probe hands {@link INSTALL} back as the `NotHere` arm of
 * its answer, so the roster publishes a row for a machine that has not got
 * `agy` with the sentence attached: the plugins panel files it under Needs
 * attention, and the detection log names it.
 *
 * THE NAME IS KOLU'S. `antigravityVocab.displayName` is what kolu's own
 * terminal rows call this agent, and this is the same import
 * `olai-plugin-claude` makes of `@kolu/acp-claude`'s `NAME`: one word both
 * products show. A module of its own, so a bench reading two strings never
 * opens the server door.
 */

import type { NotHere } from "@kolu/acp/engine"
import { antigravityVocab } from "kolu-antigravity/schemas"

/** WHAT A PERSON READS: kolu's display name for this agent. */
export const NAME = antigravityVocab.displayName

/** ...AND WHAT A MACHINE WITHOUT ONE IS TOLD, when nothing held a copy and
 *  this engine's own variable named none. Chat says something more exact in
 *  both cases it can tell apart (a row to fetch, or the fetcher switched off).
 *  Google's install page is where `agy` comes from. */
export const INSTALL: NotHere = {
  name: NAME,
  where: "https://antigravity.google/docs/install",
  why: `olai downloads \`${antigravityVocab.cli.basename}\` the first time it is used, or runs the one \`OLAI_AGY\` names`,
}

/** ...AND WHAT AN EMPTY `OLAI_AGY` SAYS: the person switched it off. */
export const OFF: NotHere = {
  name: NAME,
  where: null,
  why: `\`OLAI_AGY\` is set empty, which switches ${NAME} off`,
}

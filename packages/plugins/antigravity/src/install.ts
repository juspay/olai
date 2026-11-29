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

/** ...AND WHAT A MACHINE THAT HAS NONE IS TOLD. "On this server's PATH" rather
 *  than "on your PATH" because olai's PATH is not your shell's when it runs as a
 *  service. Google's install page is where `agy` comes from. */
export const INSTALL: NotHere = {
  name: NAME,
  where: "https://antigravity.google/docs/install",
  why: `put \`${antigravityVocab.cli.basename}\` on this server's PATH`,
}

/**
 * THE SENTENCES AN ENGINE'S ROW CARRIES THAT THE ENGINE DOES NOT OWN, for the
 * steps that assert them.
 *
 * An engine plugin owns every sentence about ITSELF — what it is, where it
 * comes from, what an empty variable means — and its own steps read those from
 * `../../src/install.ts`, a relative path inside their own row. TWO are not
 * the engine's, and both are about being DOWNLOADED: why a row that would be
 * downloaded cannot be offered while the agent downloads plugin is switched
 * off, and the words the picker puts beside a row it would download. Both are
 * chat's, because which plugin fetches and what the picker says are chat's
 * facts, and both appear in two rows' scenarios — the engine whose row says
 * it, and the plugin that does the downloading.
 *
 * It arrives here for `./storage_keys.ts`'s reason, spelled there at length: a
 * plugin reaches another plugin only through a declared static contract, and
 * `olai-plugin-chat/testlib` is a BENCH door rather than one — widening the
 * product's contract surface so a test file can spell a constant would be
 * paying for a scenario with an architectural promise. The harness is the
 * package `@olai/bundle`'s `fence.test.ts` already records as reaching a row's
 * testlib, and it reaches it for this.
 */

export { FETCH_NOTE, FETCHER_OFF } from "olai-plugin-chat/testlib";

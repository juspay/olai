/**
 * PIN (@off:): a tag whose whole effect is a program variable is refused on a
 * row that has no program.
 *
 * The roster is the generated one the harness folds, and the two rows are
 * read from it rather than invented: `kolu` is the tenant with a fake and no
 * `program` (`@kolu` only puts an executable on `PATH`), and `claude` is an
 * engine olai runs. Without the refusal `@off:kolu` changes no variable and
 * the scenario would pass as if the tag were not there — the failure mode
 * `votedWords`' own comment is about. `@fetch:` reaches the same function, so
 * the two tags cannot disagree about which rows have a program.
 */

import { expect, test } from "bun:test";

import { FAKES_ROSTER } from "@olai/bundle/e2e-fakes";

import { programOf } from "./support/engine_tags.ts";
import type { Fake } from "./support/fake.ts";

const rows = await Promise.all(
  FAKES_ROSTER.filter((row) => row.id === "kolu" || row.id === "claude")
    .map((row) => row.load()),
);
const FAKES: ReadonlyArray<Fake> = rows.map((module) => module.fake);

test("PIN (@off:): a row with no program is refused, not accepted as a no-op", () => {
  expect(() => programOf("kolu", "@off", "switch off", FAKES))
    .toThrow("@off:kolu names an engine with no program to switch off");
  // ...and the same lookup answers where there IS a program to switch off.
  expect(programOf("claude", "@off", "switch off", FAKES).harness).toBe("claude");
});

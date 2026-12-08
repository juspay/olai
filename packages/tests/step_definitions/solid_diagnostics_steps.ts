/**
 * The judge of Solid's diagnostics, shown hearing one
 * (`features/solid_diagnostics.feature`). Every other scenario is judged
 * silently in `After` (`../support/solid_diagnostics.ts`); this step is the
 * one place a finding is expected, and it takes THAT finding out of the
 * scenario's verdict only after asserting the judge would have failed the
 * scenario for it.
 *
 * NARROW ON PURPOSE: it forgives a finding of the given code raised from the
 * named function (a frame on the stack it was raised on), and nothing else.
 * Any other finding of the same code in the scenario still fails it.
 */

import * as assert from "node:assert";
import { Then } from "@cucumber/cucumber";

import { solidWords } from "../support/solid_diagnostics.ts";
import type { OlaiWorld } from "../support/world.ts";

/** Does `stack` hold a frame of the function `name`? A frame names its
 *  function before the place, in Chromium's stacks. The development client
 *  keeps its function names for this (`@olai/web`'s `src/build.ts`). */
const raisedFrom = (stack: string, name: string): boolean =>
  new RegExp(`\\bat (?:[\\w$.<>]+\\.)?${name} \\(`).test(stack);

Then(
  "Solid has raised {string} from {string} on this page, which alone would fail this scenario",
  function (this: OlaiWorld, code: string, raiser: string) {
    const ours = (finding: OlaiWorld["solidFindings"][number]): boolean =>
      finding.code === code && typeof finding.stack === "string" && raisedFrom(finding.stack, raiser);
    const heard = this.solidFindings.filter(ours);
    assert.ok(
      heard.length > 0,
      `no ${code} raised from ${raiser} was heard. This scenario needs the development binary (\`just e2e\`, OLAI_E2E_SOLID=development); ` +
        `what was heard: ${solidWords(this.solidFindings) ?? "nothing"}`,
    );
    // WHAT THE JUDGE SAYS of it is the sentence the scenario would fail with:
    // the code, the step it arrived in, and the stack it was raised on.
    const said = solidWords(heard) ?? "";
    assert.ok(said.includes(code) && said.includes("step: ") && said.includes("raised from:"), `the judge's words do not name the finding:\n${said}`);
    this.solidFindings = this.solidFindings.filter((finding) => !ours(finding));
  },
);

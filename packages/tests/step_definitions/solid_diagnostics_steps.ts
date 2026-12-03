/**
 * The judge of Solid's diagnostics, shown hearing one
 * (`features/solid_diagnostics.feature`). Every other scenario is judged
 * silently in `After` (`../support/solid_diagnostics.ts`); this step is the
 * one place a finding is expected, and it takes that finding out of the
 * scenario's verdict only after asserting the judge would have failed the
 * scenario for it.
 */

import * as assert from "node:assert";
import { Then } from "@cucumber/cucumber";

import { solidWords } from "../support/solid_diagnostics.ts";
import type { OlaiWorld } from "../support/world.ts";

Then(
  "Solid has raised {string} on this page, which alone would fail this scenario",
  function (this: OlaiWorld, code: string) {
    const heard = this.solidFindings.filter((finding) => finding.code === code);
    assert.ok(
      heard.length > 0,
      `no ${code} was heard. This scenario needs the development binary (\`just e2e\`, OLAI_E2E_SOLID=development); ` +
        `what was heard: ${solidWords(this.solidFindings) ?? "nothing"}`,
    );
    // WHAT THE JUDGE SAYS of it is the sentence the scenario would fail with:
    // the code, the step it arrived in, and the stack it was raised on.
    const said = solidWords(heard) ?? "";
    assert.ok(said.includes(code) && said.includes("step: ") && said.includes("raised from:"), `the judge's words do not name the finding:\n${said}`);
    this.solidFindings = this.solidFindings.filter((finding) => finding.code !== code);
  },
);

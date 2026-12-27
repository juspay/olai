/**
 * Dictation, driven through the browser with a stand-in for its recogniser.
 *
 * WHAT IS REAL HERE and what is not. No scenario can speak into a microphone,
 * so the browser's speech recogniser is replaced before the app loads: a
 * `Given` installs a scripted class as `SpeechRecognition` and
 * `webkitSpeechRecognition` (or removes them) through the context's init
 * script, which reaches every document opened after it — the app reads the
 * constructor off `window` when its dictation activates, exactly as it reads
 * the browser's own. Everything after the constructor is the app: the button,
 * the session, the policy, the typing at the caret, the outline's write and
 * undo.
 *
 * The stand-in behaves the way a browser's does where that decides what the
 * app sees: `start()` refuses while it is running, `stop()` and `abort()` end
 * with an `end` event a task later, an `error` is followed by `end`, and a
 * `result` event carries every result so far with `resultIndex` at the first
 * that changed. Steps drive it (a phrase heard, a phrase settled, a refusal,
 * the browser ending it) and read what the app asked of it.
 */

import * as assert from "node:assert";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import { POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import { keysSettled } from "@olai/tests/harness/settling.ts";
import { selector } from "@olai/web/testlib";
import { TESTID } from "../../src/testids.ts";
import { SERVERS_KEY } from "../../src/keys.ts";
import { prefRow, setSwitch, showPreferences } from "@olai/tests/harness/preferences.ts";
import { TESTID as PRIMITIVES } from "@olai/ui-primitives/testids.ts";

/** The recogniser a browser has, as the stand-in plays it. */
type Shape =
  /** On-device recognition ready: Chrome or Edge 139+, Firefox 160+. */
  | "device"
  /** On-device, once a speech pack is downloaded. */
  | "pack"
  /** On-device, with the pack still downloading. */
  | "downloading"
  /** No on-device way for this language: the maker's servers only. */
  | "servers"
  /** `webkitSpeechRecognition` with no `available()`: Safari. */
  | "safari"
  /** No recogniser at all: Firefox for Android, an older Firefox. */
  | "none";

/** What the app asked of the stand-in, read back by the steps. */
interface Asked {
  readonly starts: ReadonlyArray<{
    readonly lang: string;
    readonly continuous: boolean;
    readonly interimResults: boolean;
    readonly processLocally: boolean | undefined;
  }>;
  readonly stops: number;
  readonly aborts: number;
  readonly available: ReadonlyArray<{ readonly langs: ReadonlyArray<string>; readonly processLocally: boolean }>;
  readonly installs: number;
  readonly running: boolean;
  readonly language: string;
}

/** The handle the stand-in leaves on `window`, under this name. */
const HANDLE = "__olaiDictation";

/**
 * THE STAND-IN, as the init script runs it in every document. One function
 * with no closure, because Playwright serialises it into the page.
 */
const install = ({ shape, handle }: { readonly shape: Shape; readonly handle: string }): void => {
  const scope = window as unknown as Record<string, unknown>;
  delete scope["SpeechRecognition"];
  delete scope["webkitSpeechRecognition"];
  if (shape === "none") return;
  interface Result { readonly isFinal: boolean; readonly length: number; readonly 0: { readonly transcript: string } }
  const asked = {
    starts: [] as Array<{ lang: string; continuous: boolean; interimResults: boolean; processLocally: boolean | undefined }>,
    stops: 0,
    aborts: 0,
    available: [] as Array<unknown>,
    installs: 0,
  };
  let pack = shape === "pack" ? "downloadable" : shape === "downloading" ? "downloading" : shape === "servers" ? "unavailable" : "available";
  let current: StandIn | undefined;
  class StandIn {
    lang = "";
    continuous = false;
    interimResults = false;
    onresult: ((event: { resultIndex: number; results: ReadonlyArray<Result> }) => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    running = false;
    settled: Array<string> = [];
    declare processLocally?: boolean;
    constructor() {
      current = this;
    }
    start(): void {
      if (this.running) throw new DOMException("recognition has already started", "InvalidStateError");
      this.running = true;
      this.settled = [];
      asked.starts.push({
        lang: this.lang,
        continuous: this.continuous,
        interimResults: this.interimResults,
        processLocally: this.processLocally,
      });
    }
    stop(): void {
      asked.stops++;
      this.ending();
    }
    abort(): void {
      asked.aborts++;
      this.ending();
    }
    /** A browser answers `stop()` and `abort()` with `end`, after the call
     *  has returned. */
    ending(): void {
      if (!this.running) return;
      queueMicrotask(() => this.end());
    }
    end(): void {
      if (!this.running) return;
      this.running = false;
      this.onend?.();
    }
    hear(text: string, final: boolean): void {
      if (!this.running) throw new Error("the recogniser is not listening");
      const result = (transcript: string, isFinal: boolean): Result => ({ isFinal, length: 1, 0: { transcript } });
      const resultIndex = this.settled.length;
      if (final) this.settled.push(text);
      const results = [...this.settled.map((one) => result(one, true)), ...(final ? [] : [result(text, false)])];
      this.onresult?.({ resultIndex, results });
    }
    fail(code: string): void {
      if (!this.running) throw new Error("the recogniser is not listening");
      this.onerror?.({ error: code });
      this.end();
    }
  }
  const Made = StandIn as unknown as Record<string, unknown>;
  if (shape !== "safari") {
    // The instance's switch exists where on-device recognition does.
    Object.defineProperty(StandIn.prototype, "processLocally", { value: undefined, writable: true, configurable: true });
    Made["available"] = (options: unknown) => {
      asked.available.push(options);
      return Promise.resolve(pack);
    };
    Made["install"] = () => {
      asked.installs++;
      pack = "available";
      return Promise.resolve(true);
    };
    scope["SpeechRecognition"] = StandIn;
  }
  scope["webkitSpeechRecognition"] = StandIn;
  scope[handle] = {
    asked: () => ({ ...asked, running: current?.running ?? false, language: navigator.language }),
    hear: (text: string, final: boolean) => {
      if (current === undefined) throw new Error("the app made no recogniser");
      current.hear(text, final);
    },
    fail: (code: string) => current?.fail(code),
    end: () => current?.end(),
  };
};

const recognises = (shape: Shape) =>
  async function (this: OlaiWorld) {
    await this.context.addInitScript(install, { shape, handle: HANDLE });
  };

Given("the browser recognises speech on this computer", recognises("device"));
Given("the browser has to download a speech pack to recognise speech on this computer", recognises("pack"));
Given("the browser is downloading its speech pack", recognises("downloading"));
Given("the browser recognises speech only on its maker's servers", recognises("servers"));
Given("the browser recognises speech the way Safari does", recognises("safari"));
Given("the browser has no speech recognition", recognises("none"));

const asked = (world: OlaiWorld): Promise<Asked> =>
  world.page.evaluate((handle) => (window as unknown as Record<string, { asked: () => Asked }>)[handle]!.asked(), HANDLE);

/** The stand-in is running: the app's `start()` reached it, and nothing has
 *  ended it since. What a phrase can only be said into. */
const listening = async (world: OlaiWorld): Promise<void> => {
  await world.waitUntil(async () => (await asked(world)).running, "the recogniser to be listening");
};

When("the recogniser hears {string}", async function (this: OlaiWorld, text: string) {
  await listening(this);
  await this.page.evaluate(([handle, said]) =>
    (window as unknown as Record<string, { hear: (text: string, final: boolean) => void }>)[handle!]!.hear(said!, false), [HANDLE, text]);
});

When("the recogniser settles on {string}", async function (this: OlaiWorld, text: string) {
  await listening(this);
  await this.page.evaluate(([handle, said]) =>
    (window as unknown as Record<string, { hear: (text: string, final: boolean) => void }>)[handle!]!.hear(said!, true), [HANDLE, text]);
});

When("the recogniser refuses with {string}", async function (this: OlaiWorld, code: string) {
  await listening(this);
  await this.page.evaluate(([handle, said]) =>
    (window as unknown as Record<string, { fail: (code: string) => void }>)[handle!]!.fail(said!), [HANDLE, code]);
});

When("the browser stops listening by itself", async function (this: OlaiWorld) {
  await listening(this);
  await this.page.evaluate((handle) => (window as unknown as Record<string, { end: () => void }>)[handle]!.end(), HANDLE);
});

// ── the button, in each place ──────────────────────────────────────────

type Place = "in the chat" | "on the page";
const PLACE = "(in the chat|on the page)";

/** The tool in one place: the chat box's row of controls, or the corner of
 *  the outline page in front. */
const tool = (world: OlaiWorld, place: string, control: string): Locator =>
  place === "in the chat"
    ? world.chat(`[data-dictation="box"] ${control}`)
    : world.frontLane().locator(`[data-dictation="corner"] ${control}`);

const MIC = selector(TESTID.dictate);
const CAPTION = selector(TESTID.dictateCaption);

When(new RegExp(`^I click the microphone ${PLACE}$`), async function (this: OlaiWorld, place: Place) {
  const mic = tool(this, place, MIC);
  await mic.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await mic.click();
});

When(new RegExp(`^I click "(Download|Allow)" beside the microphone ${PLACE}$`), async function (this: OlaiWorld, label: string, place: Place) {
  const door = tool(this, place, selector(label === "Download" ? TESTID.dictateDownload : TESTID.dictateAllow));
  await door.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await door.click();
});

Then(new RegExp(`^there is a microphone ${PLACE}$`), async function (this: OlaiWorld, place: Place) {
  await tool(this, place, MIC).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** None DRAWN: a conversation's fold that is shut keeps its box, out of
 *  sight, and a page behind keeps its rows. */
Then(new RegExp(`^there is no microphone ${PLACE}$`), async function (this: OlaiWorld, place: Place) {
  const mics = tool(this, place, MIC);
  await this.waitUntil(async () => {
    for (const mic of await mics.all()) if (await mic.isVisible()) return false;
    return true;
  }, `no microphone ${place}`);
});

Then(new RegExp(`^the microphone ${PLACE} is (pressed|not pressed)$`), async function (this: OlaiWorld, place: Place, state: string) {
  const wanted = state === "pressed" ? "true" : "false";
  const mic = tool(this, place, MIC);
  await this.waitUntil(
    async () => (await mic.count()) === 1 && (await mic.getAttribute("aria-pressed")) === wanted,
    `the microphone ${place} to be ${state}`,
  );
});

Then(new RegExp(`^the line beside the microphone ${PLACE} reads "([^"]*)"$`), async function (this: OlaiWorld, place: Place, text: string) {
  const line = tool(this, place, CAPTION);
  await this.waitUntil(async () => (await line.count()) === 1 && (await line.innerText()).trim() === text,
    `the line beside the microphone ${place} to read ${JSON.stringify(text)}`);
  assert.strictEqual(await line.getAttribute("aria-live"), "polite");
});

Then(new RegExp(`^the line beside the microphone ${PLACE} says "([^"]*)"$`), async function (this: OlaiWorld, place: Place, text: string) {
  const line = tool(this, place, CAPTION);
  await this.waitUntil(async () => (await line.count()) === 1 && (await line.innerText()).includes(text),
    `the line beside the microphone ${place} to say ${JSON.stringify(text)}`);
});

// ── what the app asked of the recogniser ───────────────────────────────

Then("the recogniser was started {int} time(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => (await asked(this)).starts.length === count, `the recogniser to have been started ${count} time(s)`);
});

Then("the recogniser was asked to listen on this computer, in the browser's language", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await asked(this)).starts.length > 0, "the recogniser to have been started");
  const seen = await asked(this);
  const last = seen.starts.at(-1)!;
  assert.deepStrictEqual(last, { lang: seen.language, continuous: true, interimResults: true, processLocally: true });
  assert.deepStrictEqual(seen.available.at(-1), { langs: [seen.language], processLocally: true });
});

Then("the recogniser was asked to listen without keeping the audio on this computer", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await asked(this)).starts.length > 0, "the recogniser to have been started");
  const last = (await asked(this)).starts.at(-1)!;
  assert.notStrictEqual(last.processLocally, true, "the recogniser was asked to keep the audio on this computer");
});

Then("the recogniser was stopped", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await asked(this)).stops > 0, "the recogniser to have been stopped");
});

Then("the recogniser was aborted", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await asked(this)).aborts > 0, "the recogniser to have been aborted");
});

Then("the recogniser is not listening", async function (this: OlaiWorld) {
  await this.waitUntil(async () => !(await asked(this)).running, "the recogniser to have stopped listening");
});

Then("the browser was asked to download its speech pack {int} time(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => (await asked(this)).installs === count, `the speech pack to have been asked for ${count} time(s)`);
});

Then("the browser was asked where it recognises speech", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await asked(this)).available.length > 0, "available() to have been asked");
});

// ── the key ────────────────────────────────────────────────────────────

When("I press the dictation key", async function (this: OlaiWorld) {
  await this.page.keyboard.press("ControlOrMeta+d");
  await keysSettled(this);
});

Then("the recogniser was asked nothing", async function (this: OlaiWorld) {
  const seen = await asked(this);
  assert.deepStrictEqual({ available: seen.available.length, starts: seen.starts.length, installs: seen.installs },
    { available: 0, starts: 0, installs: 0 }, "the app asked the recogniser something");
});

// ── the preference ─────────────────────────────────────────────────────

/** The row's own name for the switch (`../../src/Rows.tsx`). */
const SERVERS_PREF = "dictation-servers";

Then("this browser remembers that it may send audio to its maker's servers", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await this.page.evaluate((key) => localStorage.getItem(key), SERVERS_KEY)) === "true",
    "the browser to remember the maker's servers are allowed",
  );
});

When("I let this browser send audio to its maker's servers in the preferences", async function (this: OlaiWorld) {
  await setSwitch(this.page, SERVERS_PREF, true);
});

Then("the preferences say speech is recognised {string}", async function (this: OlaiWorld, said: string) {
  await showPreferences(this.page);
  const line = this.wholeWindow().locator(selector(TESTID.prefsDictationWhere));
  await this.waitUntil(async () => (await line.count()) === 1 && (await line.innerText()).trim() === said,
    `the preferences to say speech is recognised ${JSON.stringify(said)}`);
});

Then("the preferences' switch for the maker's servers is {word}", async function (this: OlaiWorld, state: string) {
  await showPreferences(this.page);
  const control = prefRow(this, SERVERS_PREF).locator(selector(PRIMITIVES.prefsSwitch));
  await control.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const wanted = state === "on" ? "true" : "false";
  await this.waitUntil(async () => (await control.getAttribute("aria-checked")) === wanted,
    `the switch for the maker's servers to be ${state}`);
});

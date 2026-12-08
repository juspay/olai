/**
 * GOOGLE'S MAIL AND CALENDAR ON THE NOW PAGE, AS A SCENARIO DRIVES IT — a
 * Google setting written the way the preferences keep it, the day's events in
 * the fake calendar, mail arriving from a sender outside, a thread read in
 * Gmail, and the fake's call counts held from one moment to another.
 *
 * THE EVENTS ARE TODAY'S, the browser's own day (`isoDayOf`): Now reads the
 * calendar from the day its page is drawn for, and the harness cannot move the
 * clock. Everything else is the fake's invented mailbox and cast.
 */

import * as assert from "node:assert"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { Given, Then, When } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { isoDayOf } from "@olai/web/testlib"

import { fakeGoogle } from "./google_connect_steps.ts"

const ME = "alice@olai.example.com"
const ZONE = "Europe/Zurich"
const SETTINGS = "_olai/Settings.olai"

/** ONE GOOGLE SETTING, written to the plugin's row of `_olai/Settings.olai`
 *  the way the preferences keep it, every other setting left as it is. A
 *  changed setting restarts the plugin, which reconnects from the stored
 *  sign-in.
 *
 *  THE STEP ENDS ONCE THE ROW IS BACK: the server's log says the restart, and
 *  after it the open tab says its readout is live again, which it is only
 *  once the new row serves its cells. A press before that (a pick of Now's
 *  agent) would reach a server that has no Google lists yet. So the app is
 *  open before this step. */
Given("the Google setting {string} is {string}", async function (this: OlaiWorld, key: string, value: string) {
  const nodes = existsSync(join(this.scratch(), SETTINGS)) ? [...this.servedNodes(SETTINGS)] : []
  const google = nodes.find((node) => node.title === "google")
  const before = (google?.custom as Record<string, unknown> | undefined)?.[key]
  if (google) google.custom = { ...(google.custom as object), [key]: value }
  else nodes.push({ id: "google-settings", ord: "a9", title: "google", custom: { on: "yes", [key]: value } })
  const was = restartsIn(this)
  this.writeServed(SETTINGS, nodes.map((node) => JSON.stringify(node)).join("\n"))
  if (before === value) {
    restartsSeen.set(this, was)
    return
  }
  await backAfter(this, was)
})

/** A GOOGLE SETTING CHANGED IN THE PREFERENCES restarts the row the same way,
 *  and while the tab follows it the plugin card is up and takes no key: so a
 *  key pressed next (closing the preferences) waits for the row to be back,
 *  and for the card to be down. */
Then("the Google row is back after its restart, and the plugin card is down", async function (this: OlaiWorld) {
  const was = restartsSeen.get(this)
  assert.ok(was !== undefined, "no Google restart was counted from in this scenario")
  await backAfter(this, was)
  await this.connectionLive("the plugin card to come down after the Google row restarted")
})

const RESTART = `config change restarts row \\"google\\"`
const serverLines = (world: OlaiWorld) => world.serverLog.text.split("\n")
const restartsIn = (world: OlaiWorld) => serverLines(world).filter((line) => line.includes(RESTART)).length
/** How many restarts of the Google row this scenario has waited out. */
const restartsSeen = new WeakMap<OlaiWorld, number>()
/** Until the server's log says one more restart than `was`, and after the
 *  newest one the open tab says its readout is live again. */
const backAfter = async (world: OlaiWorld, was: number) => {
  await world.waitUntil(async () => restartsIn(world) > was, "the server to restart the Google row")
  await world.waitUntil(async () => {
    const all = serverLines(world)
    const at = all.findLastIndex((line) => line.includes(RESTART))
    return all.slice(at + 1).some((line) => line.includes(`message="readout changed"`) && line.includes(" to=live"))
  }, "the open tab's readout to be live again after the Google row restarted")
  restartsSeen.set(world, restartsIn(world))
}

/** THE SCRIPTED AGENT'S ANSWER for Now's next sort, from this plugin's own
 *  recordings (`../recorded/`): widget calls naming Google's lines by label,
 *  put where the stand-in reads a Now answer (`packages/tests/agent/scripted-acp.ts`). */
Given("the agent answers Now with the Google recording {string}", function (this: OlaiWorld, recording: string) {
  this.writeServed(".olai-now-answer.json", readFileSync(new URL(`../recorded/${recording}.json`, import.meta.url), "utf8"))
})

/** Five more events today, half an hour apart: a crowded stretch of the day's strip. */
Given("the fake calendar holds five meetings half an hour apart", function (this: OlaiWorld) {
  const today = isoDayOf(new Date())
  const at = (time: string) => ({ dateTime: `${today}T${time}:00+02:00`, timeZone: ZONE })
  const times = ["11:00", "11:30", "12:00", "12:30", "13:00", "13:30"]
  const said = ["stand-up", "plans with carol", "call bob about the quote", "site visit", "lunch with the joiner"]
  said.forEach((summary, index) => {
    fakeGoogle(this).calendar.add({ id: `today-meeting-${index + 1}`, status: "confirmed", summary, organizer: { email: ME, self: true }, start: at(times[index]!), end: at(times[index + 1]!) })
  })
})

/** Two events today: alice's own, and an invitation from outside she has not
 *  answered. */
Given("the fake calendar holds today's events", function (this: OlaiWorld) {
  const today = isoDayOf(new Date())
  const at = (time: string) => ({ dateTime: `${today}T${time}+02:00`, timeZone: ZONE })
  const calendar = fakeGoogle(this).calendar
  calendar.add({
    id: "today-measure", status: "confirmed", summary: "measure the kitchen", description: "Widths for cabinets.md.", location: "house",
    organizer: { email: ME, self: true }, start: at("09:00:00"), end: at("10:00:00"),
  })
  calendar.add({
    id: "today-fitting", status: "confirmed", summary: "fitting with the joiner", description: "Bring the worktop template.", location: "house",
    organizer: { email: "joiner@example.org" }, start: at("16:00:00"), end: at("17:00:00"),
    attendees: [{ email: "joiner@example.org", organizer: true, responseStatus: "accepted" }, { email: ME, self: true, responseStatus: "needsAction" }],
  })
})

/** Unread mail in the inbox from `sender`. Google's preview is the text's first
 *  eighty characters, so a longer text's end is in the text alone. */
When(
  "the fake mailbox receives thread {string} titled {string} from {string} at {string} saying {string}",
  function (this: OlaiWorld, id: string, subject: string, sender: string, date: string, text: string) {
    fakeGoogle(this).gmail.add({
      id,
      labelIds: ["INBOX", "UNREAD"],
      messages: [{ id: `m-${id}`, subject, sender, toRecipients: [ME], date, plaintextBody: text, attachments: [] }],
    })
  },
)

/** `count` more unread threads from `sender`, each a day older than the last,
 *  all older than the mailbox's own two. */
Given("the fake mailbox receives {int} more unread threads from {string}", function (this: OlaiWorld, count: number, sender: string) {
  for (let n = 1; n <= count; n++) {
    fakeGoogle(this).gmail.add({
      id: `t-more-${n}`,
      labelIds: ["INBOX", "UNREAD"],
      messages: [{ id: `m-more-${n}`, subject: `more mail ${n}`, sender, toRecipients: [ME], date: new Date(Date.UTC(2026, 7, 10 - n, 9)).toISOString(), plaintextBody: `The text of more mail ${n}.`, attachments: [] }],
    })
  }
})

Given("the fake Google asks before every search of the mailbox", function (this: OlaiWorld) {
  fakeGoogle(this).gmail.askOnEverySearch()
})

/** The next inbox search is answered with `count` threads that name an id
 *  and hold no message: threads olai cannot draw a line from. */
Given("the fake Google answers the next inbox search with {int} threads that hold no message", function (this: OlaiWorld, count: number) {
  fakeGoogle(this).gmail.answerSearchesWith({ threads: Array.from({ length: count }, (_, at) => ({ id: `t-empty-${at + 1}`, messages: [] })) })
})

/** GOOGLE'S SEARCH LAGS: the next inbox search is answered with the inbox as
 *  it is at this step, whatever changes after. */
Given("the fake Google answers the next inbox search with the inbox as it is now", function (this: OlaiWorld) {
  const gmail = fakeGoogle(this).gmail
  gmail.answerSearchesWith(gmail.searched("in:inbox is:unread"))
})

When("the fake mailbox thread {string} is read in Gmail", function (this: OlaiWorld, id: string) {
  const thread = fakeGoogle(this).gmail.threads().find((one) => one.id === id)
  assert.ok(thread !== undefined, `the fake mailbox holds no thread ${id}`)
  for (const message of thread.messages) message.labelIds = (message.labelIds ?? []).filter((label) => label !== "UNREAD")
})

When("the fake calendar's event {string} is deleted on another device", function (this: OlaiWorld, id: string) {
  assert.ok(fakeGoogle(this).calendar.events().some((event) => event.id === id), `the fake calendar holds no event ${id}`)
  fakeGoogle(this).calendar.remove(id)
})

/** THE NEXT INBOX SEARCH WAITS at the fake, unanswered, until the scenario
 *  lets it go: a gate, never a timer. */
Given("the fake Google holds its next inbox search", function (this: OlaiWorld) {
  fakeGoogle(this).holdNextSearch()
})

Then("the fake Google is holding an inbox search", async function (this: OlaiWorld) {
  await this.waitUntil(async () => fakeGoogle(this).searchHeld(), "the fake Google to hold an inbox search")
})

When("the fake Google lets the held inbox search go", function (this: OlaiWorld) {
  assert.ok(fakeGoogle(this).searchHeld(), "the fake Google holds no inbox search")
  fakeGoogle(this).releaseSearch()
})

/** The fake's call counts at one moment, per scenario, for the claim that
 *  nothing was called after it. */
const noted = new WeakMap<OlaiWorld, Readonly<Record<string, number>>>()

When("I note the fake Google's calls", function (this: OlaiWorld) {
  noted.set(this, fakeGoogle(this).calls())
})

Then("the fake Google received no call since", function (this: OlaiWorld) {
  const before = noted.get(this)
  assert.ok(before !== undefined, "this scenario noted no calls to compare with")
  assert.deepEqual(fakeGoogle(this).calls(), before)
})

/** `count` calls of Google's `tool` since the counts were noted, waited for:
 *  a look a write starts runs after the write's own answer. A count past it
 *  fails at once. */
Then("the fake Google received {int} {word} call(s) since", async function (this: OlaiWorld, count: number, tool: string) {
  const before = noted.get(this)
  assert.ok(before !== undefined, "this scenario noted no calls to compare with")
  const since = () => (fakeGoogle(this).calls()[tool] ?? 0) - (before[tool] ?? 0)
  await this.waitUntil(async () => {
    assert.ok(since() <= count, `the fake Google received ${since()} ${tool} calls since, more than ${count}`)
    return since() === count
  }, `the fake Google to receive ${count} ${tool} call(s) since`)
})

/** A LOOK'S LINE IN THE SERVER'S LOG: one line that opens with `opening`
 *  and holds `holding`, such as the look's counts. */
Then("the server's log holds a line opening {string} and holding {string}", async function (this: OlaiWorld, opening: string, holding: string) {
  await this.waitUntil(
    async () => this.serverLog.text.split("\n").some((line) => line.includes(opening) && line.includes(holding)),
    `the server's log to hold a line opening ${opening} and holding ${holding}`,
  )
})

/** NO MAIL IN THE SERVER'S LOG: none of the fake mailbox's subjects,
 *  senders, thread ids, texts or previews. */
Then("the server's log holds none of the fake mailbox's subjects, senders, thread ids or texts", function (this: OlaiWorld) {
  const words = fakeGoogle(this).gmail.threads().flatMap((thread) => [
    thread.id,
    ...thread.messages.flatMap((one) => [one.subject, one.sender, one.plaintextBody, one.snippet]),
  ]).filter((word): word is string => typeof word === "string" && word !== "")
  assert.ok(words.length > 0, "the fake mailbox holds nothing to look for")
  for (const word of words) assert.ok(!this.serverLog.text.includes(word), `the server's log holds ${JSON.stringify(word)}`)
})

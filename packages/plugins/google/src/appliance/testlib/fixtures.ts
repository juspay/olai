/**
 * WHAT A GOOGLE SCENARIO POINTS A SERVE AT — the table `@google:<name>` names
 * its fixture out of, and the two credential values `@google-doors` sets.
 *
 * The names live beside the row because which accounts and which refusals this
 * suite stands behind is the row's statement, the same kind as its testids.
 * Everything here is invented, from the docs' cast.
 */

import type { FakeGoogleInput } from "./fake-google.ts"

/** The account every scenario consents as. */
export const ADDRESS = "alice@olai.example.com"

const EVENTS = "https://www.googleapis.com/auth/calendar.events"
const MAIL = "https://www.googleapis.com/auth/gmail.modify"
const DOCUMENTS = "https://www.googleapis.com/auth/documents"

/** `@google:<name>` — the grant the fake honours. */
const GOOGLES: Readonly<Record<string, FakeGoogleInput>> = {
  /** Grants everything asked for and honours every refresh. */
  granted: { email: ADDRESS },
  /** Refuses every refresh the way Google refuses a revoked or lapsed grant. */
  refused: { email: ADDRESS, refresh: "invalid_grant" },
  /** The person left the calendar-events box unticked on the consent screen. */
  narrowed: { email: ADDRESS, withhold: [EVENTS] },
  /** The person left the Gmail box unticked on the consent screen. */
  mailless: { email: ADDRESS, withhold: [MAIL] },
  /** The person left the Google Docs box unticked on the consent screen. */
  docless: { email: ADDRESS, withhold: [DOCUMENTS] },
  /** The client's project has not enabled the Calendar MCP API. */
  disabled: { email: ADDRESS, disabled: ["calendarmcp"] },
  /** A second account, for a connection that replaces the first. */
  second: { email: "carol@olai.example.com" },
  /** An administrator's rule: Google offers Allow once and Don't allow, and no always-allow choice. */
  once: { email: ADDRESS, persistent: false },
  /** Gmail's tool server answers every call 503, as when it is out of reach for a while. */
  mailDown: { email: ADDRESS, failing: { gmailmcp: 503 } },
}

/** The two values `@google-doors` puts in the serve's environment. Neither is
 *  a secret: the suite's serve talks to a fake on loopback. */
export const DOOR_VALUES = {
  client: "olai-e2e.apps.googleusercontent.com",
  secret: "olai-e2e-not-a-secret",
} as const

/** The fixture a tag asked for, or a sentence naming what there is. */
export const googleFixture = (name: string): FakeGoogleInput => {
  const fixture = GOOGLES[name]
  if (fixture === undefined) {
    throw new Error(
      `there is no Google fixture named ${JSON.stringify(name)}: this suite's Google fixtures are ` +
        `${Object.keys(GOOGLES).map((one) => JSON.stringify(one)).join(", ")} (olai-plugin-google/appliance/testlib).`,
    )
  }
  return fixture
}

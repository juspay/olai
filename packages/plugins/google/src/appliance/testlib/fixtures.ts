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
const CALENDAR_LIST = "https://www.googleapis.com/auth/calendar.calendarlist.readonly"
const MAIL = "https://www.googleapis.com/auth/gmail.modify"
const DRIVE = "https://www.googleapis.com/auth/drive.readonly"

/** `@google:<name>` — the grant the fake honours. */
export const GOOGLES: Readonly<Record<string, FakeGoogleInput>> = {
  /** Grants everything asked for and honours every refresh. */
  granted: { email: ADDRESS },
  /** Refuses every refresh the way Google refuses a revoked or lapsed grant. */
  refused: { email: ADDRESS, refresh: "invalid_grant" },
  /** The person left the calendar-events box unticked on the consent screen. */
  narrowed: { email: ADDRESS, withhold: [EVENTS] },
  /** The person left the Gmail box unticked on the consent screen. */
  mailless: { email: ADDRESS, withhold: [MAIL] },
  /** Answers every tool call as one server-sent event. */
  streaming: { email: ADDRESS, sse: true },
  /** Offers no always-allow choice, as under an administrator's rule. */
  strict: { email: ADDRESS, persistent: false },
  /** A second account, for a connection that replaces the first. */
  second: { email: "carol@olai.example.com" },
}

/** The permissions the fake knows by name, for its own refusals. */
export const PERMISSIONS = { events: EVENTS, calendarList: CALENDAR_LIST, mail: MAIL, drive: DRIVE } as const

/** The two values `@google-doors` puts in the serve's environment. Neither is
 *  a secret: the suite's serve talks to a fake on loopback. */
export const DOOR_VALUES = {
  client: "olai-e2e.apps.googleusercontent.com",
  secret: "olai-e2e-not-a-secret",
} as const

/** The fixture a tag asked for, or a sentence naming what there is. */
export const fixtureNamed = <T>(table: Readonly<Record<string, T>>, what: string, name: string): T => {
  const fixture = table[name]
  if (fixture === undefined) {
    throw new Error(
      `there is no ${what} fixture named ${JSON.stringify(name)}: this suite's ${what} fixtures are ` +
        `${Object.keys(table).map((one) => JSON.stringify(one)).join(", ")} (olai-plugin-google/appliance/testlib).`,
    )
  }
  return fixture
}

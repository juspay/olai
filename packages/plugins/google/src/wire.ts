/**
 * GOOGLE'S OWN SURFACE — the account cell and the browser-only procedures.
 *
 * The cell is the ACCOUNT: whether this serve holds a Google sign-in, who it is
 * for, which permissions Google granted, and on the arm where something is
 * wrong, the reason. Three states rather than a boolean, because *no account*
 * and *an account Google refused* have opposite fixes.
 *
 * Both procedures are browser-only (see {@link faces}): a connect is a person
 * at a panel, and an agent acting on Google has the tools this plugin
 * registers. `connect.begin` takes the ORIGIN the page is on, because the
 * redirect address Google is handed must be this serve as the browser reached
 * it, and a socket carries no `Host`.
 *
 * This module is on the static graph of everything that reads the surface, so
 * it imports the framework and `effect` and nothing else.
 */

import { defineSurface } from "@kolu/surface/define"
import { Schema } from "effect"

/** The row id, the docs slug and the prefix of every tool. Spelled once. */
export const name = "google"

/** The word a tool's reply carries when Google asked the person before the call ran (`./tools.ts`). */
export const ASKED = "asked"

/** THE PATH GOOGLE REDIRECTS TO, on this serve's own listener. */
export const REDIRECT_PATH = "/_olai/google/oauth"

/** What every sign-in asks for before any service: who the account is. The
 *  `email` claim of the ID token in the token answer is the address the line
 *  shows, so no further call is made to learn it. */
export const SIGN_IN_SCOPES: ReadonlyArray<string> = ["openid", "email"]

/** The three arms, spelled once. */
export const AccountStatus = Schema.Literals(["absent", "connected", "fault"])
export type AccountStatus = typeof AccountStatus.Type

/**
 * THE ACCOUNT, as the header line and the Plugins line read it. Every field is
 * on every arm, so a renderer never has to know the state machine to know
 * whether a field exists.
 */
export const Account = Schema.Struct({
  status: AccountStatus,
  /** The `email` of the ID token the sign-in answered. */
  address: Schema.NullOr(Schema.String),
  /** When the access token was last refreshed, ISO. */
  refreshedAt: Schema.NullOr(Schema.String),
  /** The permissions Google granted, verbatim and space-separated, or what
   *  this serve asks for while nothing has been granted. */
  scope: Schema.String,
  /** The permissions this serve asks for that Google did not grant: a box the
   *  person left unticked on the consent screen. Empty when all were granted. */
  missing: Schema.Array(Schema.String),
  /** The switched-on services those permissions belong to, by the name a
   *  person reads (`Calendar`): their tools refuse until a Reconnect. */
  lacking: Schema.Array(Schema.String),
  /** The redirect address a person registers with Google: the page's origin
   *  plus {@link REDIRECT_PATH}, once a page has said where it is. */
  redirect: Schema.String,
  /** The fault's reason (Google's own error word, or a missing variable's
   *  sentence), or the absent arm's note on what a connect still needs. */
  reason: Schema.NullOr(Schema.String),
  /** The fault is a wait: the serve retries on its own backoff. */
  retrying: Schema.Boolean,
  /** A press of Connect would reach Google: both credentials set and the
   *  endpoint honoured. The line draws a Connect button only when this holds. */
  canConnect: Schema.Boolean,
  /** The services the settings switch on, by word (`mail`): a face that belongs
   *  to one service (the alert switch) is drawn only while it is on. */
  services: Schema.Array(Schema.String),
})
export type Account = typeof Account.Type

/** The seed, before the machine has looked. */
export const GOOGLE_UNCONNECTED: Account = {
  status: "absent",
  address: null,
  refreshedAt: null,
  scope: "",
  missing: [],
  lacking: [],
  redirect: "",
  reason: null,
  retrying: false,
  canConnect: false,
  services: [],
}

export const sameAccount: (a: Account, b: Account) => boolean = Schema.toEquivalence(Account)

/**
 * WHAT A PROCEDURE SAYS WHEN IT SAYS NO — a sentence, because it crosses the
 * wire and the line draws it beside the button that failed.
 */
export class GoogleRefusal extends Schema.TaggedError<GoogleRefusal>(
  "@olai/plugin-google/GoogleRefusal",
)("GoogleRefusal", { reason: Schema.String }) {
  override get message(): string {
    return this.reason
  }
}

/** The authorization address, and nothing else: the tab opens it. */
export const ConnectBegun = Schema.Struct({ url: Schema.String })

/**
 * ONE OF GOOGLE'S QUESTIONS, as the browser sees it. The tool's arguments and
 * Google's `requestState` stay on the server; the browser gets only what the
 * person needs to answer: which tool, Google's own Markdown message, Google's
 * question, the choices offered in Google's words, and the choice made.
 */
export const Question = Schema.Struct({
  id: Schema.String,
  /** olai's tool name: `google_calendar_create`. */
  tool: Schema.String,
  /** Google's message, Markdown somebody else wrote: drawn sanitised, never as HTML. */
  message: Schema.String,
  question: Schema.String,
  /** Google's choices, in Google's order, that olai offers: all of them, but
   *  for a question only Now's own looks wait on. */
  choices: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
  /** olai's own sentence, on a question whose choices it narrowed, saying why. */
  narrowed: Schema.optionalKey(Schema.String),
  /** The choice the person made, not yet carried to Google; `null` until then. */
  chosen: Schema.NullOr(Schema.String),
})
export type Question = typeof Question.Type

/**
 * GOOGLE REFUSED A SERVICE, NOT ONE CALL: a 403 from a tool server (an MCP
 * API the client's project has not enabled, a quota) or from a Google API, in
 * Google's own words. Held until a call to the same server goes through, or
 * the connection changes.
 */
export const ServerRefusal = Schema.Struct({
  /** The service by the name a person reads: `Calendar`. */
  service: Schema.String,
  status: Schema.Number,
  /** Google's own message. */
  message: Schema.String,
})
export type ServerRefusal = typeof ServerRefusal.Type

export const ServerRefusals = Schema.Array(ServerRefusal)
export const sameRefusals: (a: ReadonlyArray<ServerRefusal>, b: ReadonlyArray<ServerRefusal>) => boolean = Schema.toEquivalence(ServerRefusals)
export const NO_REFUSALS: ReadonlyArray<ServerRefusal> = []

export const Questions = Schema.Array(Question)
export const sameQuestions: (a: ReadonlyArray<Question>, b: ReadonlyArray<Question>) => boolean = Schema.toEquivalence(Questions)
export const NO_QUESTIONS: ReadonlyArray<Question> = []

export const surface = defineSurface({
  cells: {
    account: {
      schema: Account,
      default: GOOGLE_UNCONNECTED,
      verbs: ["get"],
      equals: sameAccount,
    },
    questions: {
      schema: Questions,
      default: NO_QUESTIONS,
      verbs: ["get"],
      equals: sameQuestions,
    },
    refusals: {
      schema: ServerRefusals,
      default: NO_REFUSALS,
      verbs: ["get"],
      equals: sameRefusals,
    },
  },
  procedures: {
    connect: {
      /** Ask for an authorization address for the page's own origin. */
      begin: {
        input: Schema.Struct({ origin: Schema.String }),
        output: ConnectBegun,
        error: GoogleRefusal,
      },
      /** Revoke at Google, forget the token, publish `absent`. */
      disconnect: {
        output: Schema.Struct({}),
        error: GoogleRefusal,
      },
    },
    question: {
      /** Store the person's choice. Nothing is sent to Google until the agent
       *  makes the same call again. */
      answer: {
        input: Schema.Struct({ id: Schema.String, choice: Schema.String }),
        output: Schema.Struct({}),
        error: GoogleRefusal,
      },
      /** Clear a stored choice. */
      withdraw: {
        input: Schema.Struct({ id: Schema.String }),
        output: Schema.Struct({}),
        error: GoogleRefusal,
      },
      /** Remove a question; nothing is sent to Google. */
      dismiss: {
        input: Schema.Struct({ id: Schema.String }),
        output: Schema.Struct({}),
        error: GoogleRefusal,
      },
    },
  },
})

/**
 * THE BROWSER'S ALONE. The cells are readings of what this serve holds, and
 * the procedures would be worse than private if an agent could call them:
 * `begin` hands out an authorization address, `disconnect` would let a
 * conversation sign the account out, and an agent that could answer Google's
 * questions would be answering them for the person. `mutates: true` on all
 * five, because none is a read.
 */
export const faces = {
  browser: {
    account: "resource",
    questions: "resource",
    refusals: "resource",
    "connect.begin": { tool: { mutates: true } },
    "connect.disconnect": { tool: { mutates: true } },
    "question.answer": { tool: { mutates: true } },
    "question.withdraw": { tool: { mutates: true } },
    "question.dismiss": { tool: { mutates: true } },
  },
} as const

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
})
export type Account = typeof Account.Type

/** The seed, before the machine has looked. */
export const GOOGLE_UNCONNECTED: Account = {
  status: "absent",
  address: null,
  refreshedAt: null,
  scope: "",
  missing: [],
  redirect: "",
  reason: null,
  retrying: false,
  canConnect: false,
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

export const surface = defineSurface({
  cells: {
    account: {
      schema: Account,
      default: GOOGLE_UNCONNECTED,
      verbs: ["get"],
      equals: sameAccount,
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
  },
})

/**
 * THE BROWSER'S ALONE. The cell is a reading of a credential this serve holds,
 * and the procedures would be worse than private if an agent could call them:
 * `begin` hands out an authorization address, and `disconnect` would let a
 * conversation sign the account out. `mutates: true` on both, because neither
 * is a read.
 */
export const faces = {
  browser: {
    account: "resource",
    "connect.begin": { tool: { mutates: true } },
    "connect.disconnect": { tool: { mutates: true } },
  },
} as const

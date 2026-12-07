/**
 * THE REDIRECT'S LANDING — one passive route, on the listener the serve
 * already has, withdrawn when the row is switched off.
 *
 * The browser lands here from Google's consent screen with a `code` and the
 * `state` this plugin minted, or with an `error`. The answer is one small page
 * in the serve's own words, with no app shell, saying what happened and that
 * the tab can be closed. Every failure is a 400 with the machine's sentence;
 * the text is escaped, because it carries an address, a query parameter and
 * Google's error description.
 */

import { Effect } from "effect"
import { HttpRouter, type HttpServerRequest, HttpServerResponse } from "effect/http"

import type { AccountMachine } from "./account.ts"
import { parseCallback } from "./oauth.ts"
import { REDIRECT_PATH } from "./wire.ts"

const page = (title: string, said: string): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font:15px/1.5 system-ui,sans-serif;margin:12vh auto;max-width:34rem;padding:0 1.5rem;color:#222">
<h1 style="font-size:1.15rem;margin:0 0 .6rem">${title}</h1>
<p style="margin:0">${said}</p>
</body></html>
`

/** HTML text, with the five characters that can end a text node or an attribute escaped. */
export const escaped = (said: string): string =>
  said
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

/** What the callback does with the machine's answer, as a pure mapping. */
export const landingOf = (
  outcome: { readonly ok: true; readonly address: string } | { readonly ok: false; readonly reason: string },
): HttpServerResponse.HttpServerResponse =>
  HttpServerResponse.text(
    outcome.ok
      ? page(escaped(`Connected as ${outcome.address}`), "You can close this tab.")
      : page("Google was not connected", escaped(outcome.reason)),
    { status: outcome.ok ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8" } },
  )

export const googleRoute = (machine: AccountMachine) =>
  HttpRouter.add("GET", REDIRECT_PATH, (request: HttpServerRequest.HttpServerRequest) =>
    Effect.gen(function*() {
      const callback = parseCallback(request.url)
      if (callback.kind === "refused") return landingOf({ ok: false, reason: callback.reason })
      const spent = yield* Effect.result(machine.complete({ code: callback.code, state: callback.state }))
      return landingOf(spent._tag === "Failure"
        ? { ok: false, reason: spent.failure.reason }
        : { ok: true, address: spent.success.address })
    }))

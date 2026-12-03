/**
 * THE NAMES A BROWSER HALF IS CHECKED AGAINST ARE THE NAMES THE PAGE HAS.
 *
 * `./names.ts` reads the browser build of `solid-js` and the browser door of
 * `@olai/plugin-api` as TEXT, because the serve that checks a plugin imports
 * neither the way the page does. A reading that missed a name would refuse a
 * plugin that works; one that invented a name would let through a plugin that
 * fails where it draws. So the readings are held here to the namespaces a
 * browser resolution actually loads, which is what this leg resolves.
 *
 * The leg resolves Solid's development build. Its export list is the
 * production build's: the two differ in what they do, not in what they name.
 */

import { expect, test } from "bun:test"
import * as api from "@olai/plugin-api"
import * as solid from "solid-js"
import { SOLID_1 } from "@olai/plugin-build/names"

import { browserReadings } from "./names.ts"

test("the browser build of solid-js, read as text, names exactly what the page's Solid exports", () => {
  expect([...browserReadings().solid].sort()).toEqual(Object.keys(solid).sort())
})

test("the browser door of @olai/plugin-api, read as text, names exactly what the page's copy exports", () => {
  // EXACTLY: Bun's scan lists value exports only, so a type the door exports
  // is not on the list, and a plugin importing one as a value
  // (`import { Plugin } from "@olai/plugin-api"`) is refused, as it would be
  // `undefined` in the tab.
  expect([...browserReadings().api].sort()).toEqual(Object.keys(api).sort())
})

test("every Solid 1 name the refusal explains is a name Solid 2 does not export", () => {
  expect(Object.keys(SOLID_1).filter((name) => name in solid)).toEqual([])
})

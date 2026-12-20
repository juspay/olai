import { expect, test } from "bun:test"

import { frontPageFor, homeHint } from "./front.ts"
import { atFile, atNode, HOME_ROUTE, zoomNode, type Route } from "./routes.ts"
import { routingIn } from "./routes.testlib.ts"

const routes = routingIn()
const seat = { title: "Now" }

test("the seat's occupant draws the bare front page", () => {
  expect(frontPageFor(HOME_ROUTE, seat)).toBe(seat)
  expect(frontPageFor(routes.routeOf("/"), seat)).toBe(seat)
})

test("a filtered or revealing front page, and every other address, go to the content handlers", () => {
  const others: ReadonlyArray<Route> = [
    routes.routeOf("/?q=tiles"),
    routes.routeOf("/#a1b2c3"),
    atNode("a1b2c3"),
    zoomNode("a1b2c3"),
    atFile("house.olai"),
    { kind: "trash" },
  ]
  for (const route of others) expect(frontPageFor(route, seat)).toBeUndefined()
})

test("an empty seat leaves the front page to the content handlers", () => {
  expect(frontPageFor(HOME_ROUTE, undefined)).toBeUndefined()
})

test("Go home's hint names the page the front page draws", () => {
  expect(homeHint(undefined)).toBe("Open the first outline")
  expect(homeHint(seat)).toBe("Open Now")
})

/**
 * Whether a route is Now: the front page, or Now's own address.
 */
import { isFrontPage } from "olai-plugin-navigation/contract"
import { type Route } from "olai-plugin-navigation/routes"
import { nowRoute } from "../route.ts"

/** Whether a route is Now: the front page, or Now's own address. */
export const isNow = (route: Route): boolean => isFrontPage(route) || nowRoute.value(route) !== null

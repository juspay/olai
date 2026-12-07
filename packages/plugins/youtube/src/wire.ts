/**
 * THE ROW'S WIRE IDENTITY, which declares no member.
 *
 * Everything this plugin offers an agent is its two tools, and they ride the
 * same `Surfaces.register` entry as this empty surface, so they leave with the
 * row. A browser has nothing to call here, so no face grants anything.
 */

import { defineSurface } from "@kolu/surface/define"

export const name = "youtube"

export const surface = defineSurface({})

export const faces = {}

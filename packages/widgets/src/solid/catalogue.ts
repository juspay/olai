/** THE DRAWINGS of the six widgets this package ships, one per widget. */
import { drawnDay } from "../day/draw.tsx"
import { drawnFocus } from "../focus/draw.tsx"
import { drawnHeadline } from "../headline/draw.tsx"
import { drawnList } from "../list/draw.tsx"
import { drawnTally } from "../tally/draw.tsx"
import { drawnTimeline } from "../timeline/draw.tsx"
import type { Drawing } from "./drawn.ts"

export const DRAWINGS: ReadonlyArray<Drawing> = [drawnHeadline, drawnDay, drawnFocus, drawnList, drawnTimeline, drawnTally]

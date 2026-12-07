/** THE DRAWINGS of the five widgets this package ships, one per widget. */
import { drawnFocus } from "../focus/draw.tsx"
import { drawnHeadline } from "../headline/draw.tsx"
import { drawnList } from "../list/draw.tsx"
import { drawnTally } from "../tally/draw.tsx"
import { drawnTimeline } from "../timeline/draw.tsx"
import type { Drawing } from "./drawn.ts"

export const DRAWINGS: ReadonlyArray<Drawing> = [drawnHeadline, drawnFocus, drawnList, drawnTimeline, drawnTally]

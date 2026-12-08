/** `@olai/widgets/solid` — the drawing half: the grid, each widget's
 *  drawing, the line every widget draws an item with, and the line of time a
 *  host draws its own list on. */
export { WidgetGrid } from "./solid/Grid.tsx"
export { DRAWINGS } from "./solid/catalogue.ts"
export { defineDrawing, type Drawing } from "./solid/drawn.ts"
export { Line, type LinkComponent } from "./solid/Line.tsx"
export { Spine, type ControlComponent, type LabelComponent } from "./solid/Spine.tsx"

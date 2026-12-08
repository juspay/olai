/** THE CATALOGUE — the six widgets this package ships, in the order their
 *  tools are offered. A host hands this list, or its own, to the generic code. */
import type { Catalogue } from "./kit.ts"
import { day } from "./day/model.ts"
import { focus } from "./focus/model.ts"
import { headline } from "./headline/model.ts"
import { list } from "./list/model.ts"
import { tally } from "./tally/model.ts"
import { timeline } from "./timeline/model.ts"

export const CATALOGUE: Catalogue = [headline, day, focus, list, timeline, tally]

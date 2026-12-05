/**
 * A SCENARIO THAT RUNS ALONE — `@alone` — and the one rule that keeps it so.
 *
 * A scenario that times the app (`chat/switching_is_instant.feature`,
 * `tabs/switch_benchmark.feature`) measures one browser and one server, and
 * every other scenario running on the same machine at the same moment is time
 * added to its number that the app did not spend. The suite runs several
 * workers at once (`./parallelism.js`), so such a scenario is only meaningful
 * if nothing runs beside it.
 *
 * So this is cucumber's own assignment rule, set once for every run: an
 * `@alone` scenario is handed to a worker only when no other scenario is in
 * progress, and while it runs no other scenario is handed out. The other
 * workers wait; the run is otherwise unchanged. A retry is not this: it would
 * only take a second measurement on the same shared machine.
 */
import { setParallelCanAssign } from "@cucumber/cucumber";

export const ALONE = "@alone";

type Pickle = { readonly tags: ReadonlyArray<{ readonly name: string }> };
const alone = (pickle: Pickle): boolean => pickle.tags.some((tag) => tag.name === ALONE);

setParallelCanAssign((pickle, inProgress) =>
  alone(pickle) ? inProgress.length === 0 : !inProgress.some(alone));

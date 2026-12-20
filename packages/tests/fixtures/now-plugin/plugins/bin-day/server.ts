import { Attention, definePlugin } from "@olai/plugin-api"
import { Effect } from "effect"

// WHAT THIS STREET PUTS OUT, kept in the source because a bin day is not in
// anybody's notes. Each line is a thing the person does, never a judgment of
// what matters: the Now page decides nothing about these two, and the agent
// that updates the page is the only thing that ever orders them.
const COLLECTIONS = [
  {
    id: "green",
    label: "Put the green bin out",
    detail: "Garden waste, taken first thing",
    tone: "notice",
  },
  {
    id: "boxes",
    label: "Flatten the packing boxes",
    detail: "They go with the paper",
  },
] as const

export default definePlugin({
  name: "bin-day",
  needs: [Attention],
  apply: Effect.gen(function*() {
    // ONE SOURCE, FOR AS LONG AS THIS PLUGIN RUNS. Switch the plugin off and
    // the heading goes with it, because the registration ends with the scope
    // `apply` runs in.
    yield* (yield* Attention).register({
      said: "Bin day",
      order: 50,
      // `day` is the day the page is being drawn for, so a line carries it and
      // a timeline the agent asks for has something to put it on.
      read: (day) => Effect.succeed({ items: COLLECTIONS.map((one) => ({ ...one, at: day })) }),
    })
  }),
})

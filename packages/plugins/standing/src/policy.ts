/**
 * THREE KEYS NO AGENT MAY WRITE — reserved at olai's own write door, in every
 * build, whether or not this plugin's server row is composed.
 *
 * `standing-on` switches a standing instruction on: an agent that could write
 * it could set itself running on a clock nobody chose. `standing-ran` and
 * `standing-run` are olai's own record of what ran: an agent that could write
 * them could hide a run or make one up. `standing-when` is not here: an agent
 * may write an instruction, and a person turns it on.
 *
 * Like every policy module, this one is in the host's permanent entry closure
 * and imports nothing; `./kinds.ts` spells the same keys for the runtime and
 * `packages/bundle/src/settings.test.ts` holds them equal.
 */
export const writeReservations = [
  {
    key: "standing-on",
    says: "it switches a standing instruction on, and only a person's press on its row may do that",
  },
  {
    key: "standing-ran",
    says: "it is when a standing instruction last ran, and only olai's own run writes it",
  },
  {
    key: "standing-run",
    says: "it is how a standing instruction's run ended, and only olai's own run writes it",
  },
]

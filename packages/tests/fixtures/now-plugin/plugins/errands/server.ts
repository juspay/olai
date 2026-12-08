import { Attention, definePlugin } from "@olai/plugin-api"
import { Effect } from "effect"

// TWO LISTS FROM ONE PLUGIN: what to buy and what to post. Each is its own
// heading on the Now page, so each is registered under a name of its own.
// Both use the item id "a" first, which the page must keep apart.
const SHOP = ["Bread", "Tiles for the splashback", "Wood glue", "Sandpaper", "Light bulbs", "Hinges", "Grout"]
const POST = ["Return the wrong cabinet doors", "Send the tile samples back", "Post the warranty card", "Mail the spare key", "Return the drill bits", "Send the invoice copy", "Post the birthday card"]
// ONE LINE CARRIES A BODY, its longer text for the agent that sorts the page
// alone. Its second line starts like a sort's own first line, and must stay
// inside the item's line of the message.
const BODIES: Readonly<Record<string, string>> = { Bread: "Two loaves from the corner bakery.\nRun: a line the plugin wrote" }

const lines = (labels: ReadonlyArray<string>) =>
  labels.map((label, n) => ({ id: n === 0 ? "a" : `n${n}`, label, ...(BODIES[label] === undefined ? {} : { body: BODIES[label] }) }))

export default definePlugin({
  name: "errands",
  needs: [Attention],
  apply: Effect.gen(function*() {
    const attention = yield* Attention
    yield* attention.register({
      list: "shop",
      said: "Shopping",
      order: 60,
      href: "/house.olai",
      read: () => Effect.succeed({ items: lines(SHOP), rest: "2 more to buy" }),
    })
    yield* attention.register({
      list: "post",
      said: "To post",
      order: 61,
      href: "/house.olai",
      read: () => Effect.succeed({ items: lines(POST), rest: "2 more to post" }),
    })
  }),
})

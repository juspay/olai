/**
 * THE SERVICES' OWN BENCH — what a registration does to the table it writes
 * into, and what it does when the composition root refuses it.
 *
 * The claims in `@olai/bundle` are about the COMPOSITION and the ones in
 * `@olai/server` are about the WIRING; what is left, and what is here, is the
 * one thing neither can ask: whether a service's table tells the truth after a
 * registration that did not take.
 *
 * ## The plugins here are Effects, which is what makes half of this readable
 *
 * A case builds the runtime with {@link openPlugins}, mounts a plugin written
 * exactly as a real one is, and reads the doors. What it does NOT do is reach
 * for a Cordis context: there is none to reach for, in this package or in any
 * other but one.
 */
import { openTestPlugins as openPlugins } from "@olai/plugin-api/testlib"
import { expect, test } from "bun:test"
import { Cause, Deferred, Effect, Exit, Fiber, Layer, Logger, Queue, Scope, Stream, SubscriptionRef } from "effect"

import {
  ConfigurationSource,
  ConfigurationWatch,
  Conversations,
  ConversationsWatch,
  Deliveries,
  DeliveriesWatch,
  LocalState,
  Ledger,
  Machine,
  SERVICE_KEYS,
  definePlugin,
  Kinds,
  type Mounted,
  mountPlugin,
  Offers,

  Ops,
  type PluginsConfig,
  SessionStart,
  serviceTag,
  Surfaces,
  Vault,
  vaultEvents,
  Wakes,
  Attention,
  Bundle,
  Watching,
} from "./services.ts"
import type { AttentionItem } from "./services.ts"
import type { Configuration } from "./configuration.ts"

/** What a probe answers on a machine that simply does not have the tool — the
 *  ordinary arm, and the one these cases need because none of them is about
 *  what a probe FOUND. */
const NOTHING_FOUND = { server: null, missing: null }

/** A sibling with nothing on it — what these cases register, since none of them
 *  is about a surface. */
const NOTHING = { surface: { spec: {} }, faces: {}, deps: {} }

/** A whole wake, because every field of one is required and none of the cases
 *  below is about the words. */
const WAKING = {
  subject: "terminal activity",
  from: "terminals from",
  waiting: { one: "line", many: "lines" },
  walks: "nodes" as const,
  faults: { gone: "the file left", unwatchable: "not an outline" },
}

/** WHAT WAS LOGGED, for the containment cases. Inlined rather than borrowed from
 *  `@olai/log`, because this package declares nothing but `effect` and
 *  `solid-js` and a bench is not a reason to grow that. */
const collector = (): { readonly layer: Layer.Layer<never>; readonly said: Array<string> } => {
  const said: Array<string> = []
  const logger = Logger.make<unknown, void>(({ cause, logLevel, message }) => {
    if (logLevel !== "Warn") return
    // THE CAUSE IS ITS OWN FIELD, not part of the message — which is exactly the
    // arrangement these cases are about: the door says WHOSE handler failed and
    // the runtime carries WHAT it failed with, and a line has to have both.
    const words = (Array.isArray(message) ? message : [message]).map(String)
    if (cause.reasons.length > 0) words.push(String(Cause.squash(cause)))
    said.push(words.join(" "))
  })
  return { layer: Logger.layer([logger]), said }
}

/** The ordinary runtime for a case: nothing the plugins here name is a real
 *  thing, because none of these cases is about one. */
const runtime = (config: Partial<PluginsConfig> = {}) =>
  openPlugins({
    vars: {},
    now: () => "2026-09-02T00:00:00.000Z",
    served: "/tmp/x",
    ...config,
  })

/** One plugin that registers a sibling, mounted under `name`. */
const registering = (name: string) =>
  definePlugin({
    name,
    needs: [Surfaces],
    apply: Effect.gen(function*() {
      yield* (yield* Surfaces).register(NOTHING)
    }),
  })

/**
 * A SIBLING THE ROOT REFUSED IS NOT IN THE TABLE, and the plugin that registered
 * it is the only one that fails.
 *
 * ## The defect this is about
 *
 * `register` set the entry, told the root, and returned. A `changed()` that
 * threw left the entry in the table, because a failure in `acquire` is a
 * resource that was never acquired and its release never runs. The plugin landed
 * `failed`, which is what the containment claim says — and its sibling was still
 * composed, so the NEXT plugin to register re-ran the re-compose, which retried
 * the bad mount and threw inside THAT plugin's `apply`. One plugin's mis-shaped
 * surface took down every plugin that arrived after it, each of them failing on
 * somebody else's refusal.
 *
 * The claim the phase makes — "a plugin whose `apply` fails installed nothing,
 * and its siblings stay running" — was false on exactly this path, which is why
 * it is a case rather than a paragraph.
 */
test("a sibling the composition root refused leaves the table, and takes only its own plugin down", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const seen: Array<number> = []
    // A REFUSAL AND NOT A CRASH is what the composition root actually does: the
    // rooted bundle's `mount` is transactional, so a sibling with deps that do
    // not match its surface, or a key already mounted, throws out of the
    // re-compose — which is this callback, standing in for it.
    // A HOLDER, because the callback is handed over before the thing it reads
    // exists — which is the same order the composition root keeps, and the reason
    // its own re-compose arrives through one.
    const table: { composed: () => ReadonlyArray<{ readonly name: string }> } = { composed: () => [] }
    const opened = yield* runtime({
      changed: () => {
        seen.push(table.composed().length)
        if (table.composed().some((one) => one.name === "bad")) {
          throw new Error("re-compose refuses bad")
        }
      },
    })
    table.composed = opened.composed

    const good = yield* mountPlugin(opened.host, registering("good"))
    const bad = yield* mountPlugin(opened.host, registering("bad"))
    const later = yield* mountPlugin(opened.host, registering("later"))

    // The refused one is gone from the table, so nothing downstream can be told
    // it is composed — the roster reads this list, and a row saying `running`
    // about a sibling with no tag on the wire is the one thing it may not say.
    expect(opened.composed().map((one) => one.name)).toEqual(["good", "later"])

    // ...and the failure is exactly one plugin's.
    expect([
      (yield* good.report).state,
      (yield* bad.report).state,
      (yield* later.report).state,
    ]).toEqual(["running", "failed", "running"])

    // The re-compose was told about every registration, including the one it
    // refused — so the case is not passing because nothing was ever composed.
    expect(seen.length).toBeGreaterThanOrEqual(3)
  })))
})

/**
 * ...AND THE ORDINARY DISPOSE still takes a sibling out, which is what keeps the
 * case above from passing over a `register` that never wrote anything.
 */
test("an unloaded plugin's sibling leaves the table too", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const mounted = yield* mountPlugin(plugins.host, registering("kolu"))
    expect(plugins.composed().map((one) => one.name)).toEqual(["kolu"])
    yield* mounted.dispose
    expect(plugins.composed()).toEqual([])
  })))
})

/**
 * THE SAME QUESTION ASKED OF `kinds`, because it is the other registration that
 * can refuse — and the answer is different, which is worth pinning rather than
 * leaving a reader to assume symmetry.
 *
 * `register` refuses BEFORE it acquires anything (a second claim on one word is
 * a death with both plugins named), so there is no half-written entry for a
 * failure to leave behind. What this holds is that the refusing plugin's OWN
 * word is not in the table either, and the first plugin's is.
 */
test("a kind refused for collision leaves the first plugin's word standing and adds none", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const kind = { kind: "terminal", takes: "a terminal", admits: () => true }
    const teaching = (name: string) =>
      definePlugin({
        name,
        needs: [Kinds],
        apply: Effect.gen(function*() {
          yield* (yield* Kinds).register(kind)
        }),
      })
    const first = yield* mountPlugin(plugins.host, teaching("kolu"))
    const second = yield* mountPlugin(plugins.host, teaching("kolu"))

    expect([...plugins.kinds().keys()]).toEqual(["kolu-terminal"])
    expect([(yield* first.report).state, (yield* second.report).state]).toEqual([
      "running",
      "failed",
    ])
  })))
})
/**
 * WHAT A PLUGIN REGISTERS IS ON THE LIST, AND IT IS STAMPED WITH ITS NAME —
 * the `chat/session-start` contract, held where it can be false.
 *
 * ## The two defects this is about, one retired and one made unrepresentable
 *
 * It was a WATERFALL, and the composition root fired it and returned the
 * payload without awaiting the dispatch — which worked for exactly as long as
 * every listener was synchronous up to its `next()`. A plugin that yielded
 * anything before its push would have been silently absent from EVERY session,
 * for ever, with nothing red, on the one path whose whole subject is a tool that
 * is missing. Registration is an ordinary `acquireRelease` on the plugin's scope
 * now, so there is no dispatch to fail to await.
 *
 * And a plugin SIGNED ITS OWN NAME into that payload, where every other keyed
 * door reads the word off the fiber. It cannot: the door takes an Effect and
 * nothing else, and the name below is the one the runtime bound each plugin
 * under.
 *
 * ## THE LIST IS THE OFFERING ROW'S, which is what makes this a claim about core
 *
 * `session-start` is one of the four a row offers, and core provides none of
 * them — so the collecting end below is a plugin, exactly as the chat row is,
 * and what is on trial here is the only part that is still core's: the STAMP.
 * The provision is called once per NAMING plugin with the word the loader bound
 * that fiber under, so `ask` has no parameter to sign and none of these plugins
 * could sign one. It reads its own list back because there is nowhere else the
 * list could be.
 */
const collecting = (asked: Array<{ readonly name: string }>) =>
  definePlugin({
    name: "chat",
    needs: [Offers],
    apply: Effect.gen(function*() {
      yield* (yield* Offers).offer(SessionStart, (plugin) => ({
        // THE ONLY THING THE CALLER GIVES IS THE PROBE. The name is this
        // provision's argument, which is the fiber's own word.
        ask: () =>
          Effect.acquireRelease(
            Effect.sync(() => {
              asked.push({ name: plugin })
            }),
            () =>
              Effect.sync(() => {
                const at = asked.findIndex((one) => one.name === plugin)
                if (at >= 0) asked.splice(at, 1)
              }),
          ),
      }))
    }),
  })

test("what a plugin asks is on the list, under the name its fiber was bound with", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const asked: Array<{ readonly name: string }> = []
    yield* mountPlugin(plugins.host, collecting(asked))
    const order: Array<string> = []
    const asking = (name: string, slow: boolean) =>
      definePlugin({
        name,
        needs: [SessionStart],
        apply: Effect.gen(function*() {
          // A yield of any kind before the registration — which is what a
          // plugin that read a file, or asked another service, would do.
          if (slow) yield* Effect.yieldNow
          order.push(name)
          // NO NAME IS WRITTEN HERE, and there is no parameter to write one in.
          yield* (yield* SessionStart).ask(Effect.succeed(NOTHING_FOUND))
        }),
      })
    yield* mountPlugin(plugins.host, asking("prompt", false))
    yield* mountPlugin(plugins.host, asking("slow", true))

    expect(asked.map((one) => one.name)).toEqual(["prompt", "slow"])
    expect(order).toEqual(["prompt", "slow"])
  })))
})

/** ...and a plugin that has unloaded contributes nothing to the next session,
 *  which is the whole reason the registration is a finalizer on its own scope
 *  rather than an entry somebody remembers to remove. */
test("an unloaded plugin is off the next session's list", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const asked: Array<{ readonly name: string }> = []
    yield* mountPlugin(plugins.host, collecting(asked))
    const mounted = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "kolu",
        needs: [SessionStart],
        apply: Effect.gen(function*() {
          yield* (yield* SessionStart).ask(Effect.succeed(NOTHING_FOUND))
        }),
      }),
    )
    expect(asked.map((one) => one.name)).toEqual(["kolu"])
    yield* mounted.dispose
    expect(asked).toEqual([])
  })))
})

/**
 * A LISTENER THAT FAILS IS ONE LISTENER'S PROBLEM — which the composition root's
 * header asserted for a year and the dispatcher did not hold.
 *
 * `vault/revision` and `vault/unloaded` were Cordis EMITS, and the root said of
 * them: *"Both are EMITS, so a listener that throws is one listener's problem —
 * the dispatcher contains it."* Cordis's `emit` is a bare loop of
 * `Reflect.apply` with no `try` in it, so a plugin that threw on a revision took
 * two things that were never its to take: every LATER plugin on that revision,
 * and the directory fiber that published it.
 *
 * The doors wrap once, and this is the case that says so: the arrangement is
 * only worth anything if a handler that dies leaves its neighbour and its caller
 * standing.
 */
test("a vault listener that dies costs the next plugin nothing", async () => {
  const heard: Array<string> = []
  const { layer, said } = collector()
  await Effect.runPromise(
    Effect.scoped(Effect.gen(function*() {
      const plugins = yield* runtime()
      // TWO PLUGINS, and the failing one FIRST: the failure this pins is a loop
      // that stops, so a case with the thrower last would pass over a dispatcher
      // that contains nothing at all.
      yield* mountPlugin(
        plugins.host,
        definePlugin({
          name: "thrower",
          needs: [Vault],
          apply: Effect.gen(function*() {
            yield* (yield* Vault).revision(() =>
              Effect.die(new Error("a walk this plugin could not finish"))
            )
          }),
        }),
      )
      yield* mountPlugin(
        plugins.host,
        definePlugin({
          name: "neighbour",
          needs: [Vault],
          apply: Effect.gen(function*() {
            yield* (yield* Vault).revision(() => Effect.sync(() => void heard.push("neighbour")))
          }),
        }),
      )

      // THE CALLER IS STILL STANDING, which is the half that matters most: this
      // is rung inside the store's own fiber, and a failure out of it would fail
      // the directory read rather than one plugin's walk.
      yield* plugins.published({ rev: 1 })
    })).pipe(Effect.provide(layer)),
  )
  // ...the neighbour heard the revision the thrower did not finish...
  expect(heard).toEqual(["neighbour"])
  // ...and the failure was SAID, on the owner's channel, with the plugin's name
  // on it. A contained fault nobody is told about is the same silence the
  // uncontained one had, one layer in.
  expect(said).toHaveLength(1)
  expect(said[0]).toContain("thrower")
  expect(said[0]).toContain("a walk this plugin could not finish")
  // ...and the neighbour is not blamed for it.
  expect(said[0]).not.toContain("neighbour")
})

/** ...and the same for the store going quiet, which is the other door and the
 *  one whose NAME has been misread before: `unloaded` says the STORE has never
 *  published, not that the plugin is being torn down. */
test("an unloaded listener that dies costs the next plugin nothing", async () => {
  const heard: Array<string> = []
  const { layer, said } = collector()
  await Effect.runPromise(
    Effect.scoped(Effect.gen(function*() {
      const plugins = yield* runtime()
      yield* mountPlugin(
        plugins.host,
        definePlugin({
          name: "thrower",
          needs: [Vault],
          apply: Effect.gen(function*() {
            yield* (yield* Vault).unloaded(Effect.die(new Error("nope")))
          }),
        }),
      )
      yield* mountPlugin(
        plugins.host,
        definePlugin({
          name: "neighbour",
          needs: [Vault],
          apply: Effect.gen(function*() {
            yield* (yield* Vault).unloaded(Effect.sync(() => void heard.push("neighbour")))
          }),
        }),
      )
      yield* plugins.quiet
    })).pipe(Effect.provide(layer)),
  )
  expect(heard).toEqual(["neighbour"])
  expect(said[0]).toContain("thrower")
})

/** A LISTENER LEAVES WITH ITS PLUGIN, like every other registration here — the
 *  subscription is a finalizer on the plugin's scope, so unloading it takes the
 *  subscription out of the set and nothing has to remember to. */
test("a vault listener goes when its plugin does", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const heard: Array<string> = []
    const plugins = yield* runtime()
    const mounted = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "leaver",
        needs: [Vault],
        apply: Effect.gen(function*() {
          yield* (yield* Vault).revision(() => Effect.sync(() => void heard.push("leaver")))
        }),
      }),
    )
    yield* plugins.published({ rev: 1 })
    expect(heard).toEqual(["leaver"])
    yield* mounted.dispose
    yield* plugins.published({ rev: 2 })
    expect(heard).toEqual(["leaver"])
  })))
})

/**
 * THE STAMP IS THE FIBER'S, asked of the door where getting it wrong costs the
 * most: a plugin's doorbell reaches conversations somebody scoped to THAT
 * plugin, and there is no argument on either verb by which one could name
 * another.
 *
 * THROUGH THE ROW THAT OFFERS IT, because that is the only way `deliveries`
 * exists — core provides none of the four. So the provision under test is a
 * plugin's, and what is core's is the thing being asserted: it is called once
 * per NAMING plugin, with the word the loader bound that fiber under.
 */
test("the doorbell's door is keyed by the plugin, with no way to spell another's", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const asked: Array<string> = []
    const plugins = yield* runtime()
    yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "chat",
        needs: [Offers],
        apply: Effect.gen(function*() {
          yield* (yield* Offers).offer(Deliveries, (plugin) => {
            asked.push(plugin)
            return {
              reaches: () => true,
              reached: Effect.void,
              scopes: () => [{ agent: "a", session: "s", pick: `${plugin}.olai`, current: () => true }],

              deliver: () => Effect.void,
              notify: () => Effect.void,
            }
          })
        }),
      }),
    )
    const seen: Array<string> = []
    const looking = (name: string) =>
      definePlugin({
        name,
        needs: [Deliveries],
        apply: Effect.gen(function*() {
          for (const scope of (yield* Deliveries).scopes()) seen.push(String(scope.pick))
        }),
      })
    yield* mountPlugin(plugins.host, looking("kolu"))
    yield* mountPlugin(plugins.host, looking("odu"))
    expect(seen).toEqual(["kolu.olai", "odu.olai"])
    expect(asked).toEqual(["kolu", "odu"])
  })))
})

/** THE LOCAL-STATE DOOR IS MINTED ONCE per plugin, which is what orders its writes —
 *  the chain that keeps a later snapshot from losing a rename race to an earlier
 *  one lives on the door, so a door minted per CALL orders nothing. It was
 *  minted per call. */
test("a plugin's local-state door is one door, however many times it is used", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    let minted = 0
    const plugins = yield* runtime({
      localStateFor: () => {
        minted += 1
        let record: Record<string, unknown> | null = null
        return {
          load: Effect.sync(() => record),
          save: (value) => Effect.sync(() => void (record = value)),
          directory: Effect.fail({ _tag: "StateFailure", why: "unused here" }),
        }
      },
    })
    yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "spaces",
        needs: [LocalState],
        apply: Effect.gen(function*() {
          const localState = yield* LocalState
          yield* Effect.orDie(localState.save({ queue: ["B"] }))
          yield* Effect.orDie(localState.save({ queue: [] }))
          expect(yield* localState.load).toEqual({ queue: [] })
        }),
      }),
    )
    // ONE door for the whole plugin, three uses of it.
    expect(minted).toBe(1)
    // ...and a second plugin gets its own, which is the other half of the keying.
    yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "other",
        needs: [LocalState],
        apply: Effect.gen(function*() {
          expect(yield* (yield* LocalState).load).toBeNull()
        }),
      }),
    )
    expect(minted).toBe(2)
  })))
})

/**
 * ...AND ONE DOOR PER PLUGIN NAME, which is the half the case above could not
 * see: it minted per ACTIVATION, and one plugin can activate twice.
 *
 * A plugin that unloads and comes back is two fibers writing ONE FILE, and the
 * chain that orders those writes lives on the door — so a second door is a second
 * chain and a save still in flight from the first activation can land after one
 * handed over by the second. Unreachable while nothing unloaded a server half
 * mid-serve; a row that stands behind another row's doors makes it routine.
 */
test("a plugin that comes back writes down the chain it was already writing down", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    let minted = 0
    const plugins = yield* runtime({
      localStateFor: () => {
        minted += 1
        let record: Record<string, unknown> | null = null
        return {
          load: Effect.sync(() => record),
          save: (value) => Effect.sync(() => void (record = value)),
          directory: Effect.fail({ _tag: "StateFailure", why: "unused here" }),
        }
      },
    })
    const spaces = definePlugin({
      name: "spaces",
      needs: [LocalState],
      apply: Effect.gen(function*() {
        yield* Effect.orDie((yield* LocalState).save({ queue: ["B"] }))
      }),
    })
    const first = yield* mountPlugin(plugins.host, spaces)
    yield* first.dispose
    const again = yield* mountPlugin(plugins.host, spaces)
    expect((yield* again.report).state).toBe("running")
    expect(minted).toBe(1)
  })))
})

/**
 * WHAT EVERY RINGING PLUGIN DECLARED, READ BY A PLUGIN — the one read side on
 * this door, and the reason it is READ AFRESH rather than handed over as a table.
 *
 * The reading that needs it refuses a conversation scope written for a plugin
 * that declared no wake, and a plugin that unloaded between one refusal and the
 * next has taken its declaration with it. A snapshot would go on offering a
 * doorbell nobody is behind, which is the silence the whole fault machinery
 * exists to break.
 */
test("what a plugin reads off wakes is what is declared right now, not what was", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const ringing = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "kolu",
        needs: [Wakes],
        apply: Effect.gen(function*() {
          yield* (yield* Wakes).register(WAKING)
        }),
      }),
    )
    // THE READER IS A PLUGIN TOO, holding the Effect rather than its answer —
    // which is the only way to ask the question twice.
    let asking: Effect.Effect<ReadonlyMap<string, unknown>> = Effect.succeed(new Map())
    let current: () => ReadonlyMap<string, unknown> = () => new Map()
    yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "chat",
        needs: [Wakes],
        apply: Effect.gen(function*() {
          const wakes = yield* Wakes
          asking = wakes.declared
          current = wakes.current
        }),
      }),
    )
    expect([...(yield* asking).keys()]).toEqual(["kolu"])
    expect([...current().keys()]).toEqual(["kolu"])
    const first = current().get("kolu")
    yield* ringing.dispose
    expect([...(yield* asking).keys()]).toEqual([])
    expect([...current().keys()]).toEqual([])
    yield* mountPlugin(plugins.host, definePlugin({
      name: "kolu", needs: [Wakes], apply: Effect.gen(function*() {
        yield* (yield* Wakes).register(WAKING)
      }),
    }))
    expect(current().get("kolu")).not.toBe(first)
    expect(current().get("kolu")).toBe((yield* asking).get("kolu"))
  })))
})

/** ONE PLUGIN'S ROW, as the word and the sentence a person would read.
 *
 *  A refusal in `offer` is a DEATH — the fiber lands `failed` carrying what it
 *  threw, verbatim — so the cases below assert the WORDS rather than a boolean
 *  about them: the whole reason the claim is taken in this file rather than left
 *  to the runtime is that the runtime's own sentence names neither author. An
 *  empty second element is a row that did not fail, which is what the cases that
 *  expect `running` read. */
const rowOf = (mounted: Mounted) =>
  Effect.map(mounted.report, (report) => [
    report.state,
    report.state === "failed" ? report.fault ?? "" : "",
  ] as const)

/**
 * A REFUSED WRITE REACHES WHOEVER IS WATCHING WRITES — and the seam is new, so
 * this is the claim that says it is connected at all.
 *
 * ## The wire it replaced was a direct call
 *
 * `@olai/server`'s ops layer used to hand a refusal straight to the chat, in one
 * statement, because the composition root held both: `onRefusal: (request,
 * failure) => chat.recordRefusal(request.op, failure)`. The chat is a ROW now,
 * so the refusal crosses a bus — the root rings {@link Plugins.refused} and the
 * plugin subscribes on {@link Ops.refused} — and a bus that was wired to nothing
 * would look exactly like a serve nobody has refused a write in. What a person
 * would see is a tool call turned down and a transcript that never says so.
 *
 * ## Two things at once, and both are the seam rather than the payload
 *
 * That a subscriber is TOLD, with the write's own verb and its failure carried
 * through untouched; and that a plugin which unloaded is not — the subscription
 * is a finalizer on the calling plugin's scope, which is what makes "a plugin
 * that left stops being told" true without anybody remembering to say so.
 */
test("a refused write reaches every plugin watching writes, and stops when one leaves", async () => {
  const heard: Array<{ readonly who: string; readonly op: string; readonly tag: string; readonly writer: string }> = []
  await Effect.runPromise(
    Effect.scoped(Effect.gen(function*() {
      const plugins = yield* runtime()
      const watching = (name: string) =>
        definePlugin({
          name,
          needs: [Ops],
          apply: Effect.gen(function*() {
            yield* (yield* Ops).refused((refusal) =>
              Effect.sync(() => {
                heard.push({ who: name, op: refusal.op, tag: refusal.failure._tag, writer: refusal.writer })
              })
            )
          }),
        })
      const mirror = yield* mountPlugin(plugins.host, watching("mirror"))
      yield* mountPlugin(plugins.host, watching("panel"))

      yield* plugins.refused({ op: "prop", failure: { _tag: "UsageFailure" }, writer: "web" })
      // BOTH, in subscription order, each with the verb and the failure's own
      // tag — the payload is carried and not composed around.
      expect(heard).toEqual([
        { who: "mirror", op: "prop", tag: "UsageFailure", writer: "web" },
        { who: "panel", op: "prop", tag: "UsageFailure", writer: "web" },
      ])

      // ...and a plugin that leaves stops being told, which is the half a
      // hand-rolled bus gets wrong.
      heard.length = 0
      yield* mirror.dispose
      yield* plugins.refused({ op: "trash", failure: { _tag: "ValidationFailure" }, writer: "chat-agent" })
      expect(heard).toEqual([{ who: "panel", op: "trash", tag: "ValidationFailure", writer: "chat-agent" }])
    })),
  )
})

test("a plugin that offers a door core keeps is refused, and only that plugin falls over", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const greedy = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "kolu",
        needs: [Offers],
        apply: Effect.gen(function*() {
          const offers = yield* Offers
          // WHAT A PLUGIN WOULD HAVE TO WRITE to try, spelled out rather than
          // hidden in a helper: there is no overload for this and there is no
          // arm of the interface where one could be added.
          const past = offers.offer as unknown as (
            key: unknown,
            door: unknown,
          ) => Effect.Effect<void, never, Scope.Scope>
          yield* past(Kinds, () => ({ register: () => Effect.void }))
        }),
      }),
    )
    const [state, fault] = yield* rowOf(greedy)
    expect(state).toBe("failed")
    expect(fault).toContain("\"kolu\"")
    expect(fault).toContain("\"kinds\"")
    expect(fault).toContain("not one of the doors a row may hold")

    // ...and the vocabulary is untouched: the refusal happened before anything
    // was provided, so `kinds` is still core's and a plugin that teaches a word
    // still can.
    const teaching = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "odu",
        needs: [Kinds],
        apply: Effect.gen(function*() {
          yield* (yield* Kinds).register({ kind: "run", takes: "a run id", admits: () => true })
        }),
      }),
    )
    expect((yield* teaching.report).state).toBe("running")
    expect([...plugins.kinds().keys()]).toEqual(["odu-run"])
  })))
})

/** Cordis refuses the duplicate; olai names both rows and preserves ownership. */
test("core doors accept alternative providers, refuse collisions and permit replacement", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const seen: Array<string> = []
    const consumer = yield* mountPlugin(plugins.host, definePlugin({
      name: "observer", needs: [Watching], apply: Effect.gen(function*() {
        yield* (yield* Watching).subscribe(() => Effect.void)
      }),
    }))
    expect((yield* consumer.report).state).toBe("waiting")
    const offering = (name: string) =>
      definePlugin({
        name,
        needs: [Offers],
        apply: Effect.gen(function*() {
          yield* (yield* Offers).offer(Watching, () => ({ subscribe: () => Effect.sync(() => { seen.push(name) }) }))
        }),
      })
    const first = yield* mountPlugin(plugins.host, offering("first-provider"))
    const second = yield* mountPlugin(plugins.host, offering("replacement-provider"))

    expect((yield* first.report).state).toBe("running")
    const [state, fault] = yield* rowOf(second)
    expect(state).toBe("failed")
    expect(fault).toBe(
      'plugins: "first-provider" and "replacement-provider" both offer "watching" — a '
        + "service stands behind one row, and the second would leave every "
        + "plugin that named it holding whichever was mounted last.",
    )
    expect([...plugins.offers()]).toEqual([["watching", "first-provider"]])
    yield* second.dispose
    expect([...plugins.offers()]).toEqual([["watching", "first-provider"]])

    yield* first.dispose
    expect((yield* consumer.report).state).toBe("waiting")
    expect([...plugins.offers()]).toEqual([])
    const replacement = yield* mountPlugin(plugins.host, offering("replacement-provider"))
    expect((yield* replacement.report).state).toBe("running")
    expect([...plugins.offers()]).toEqual([["watching", "replacement-provider"]])
    expect((yield* consumer.report).state).toBe("running")
    expect(seen).toEqual(["first-provider", "replacement-provider"])
  })))
})

/**
 * WHAT A ROW OFFERS IS WHAT ITS DEPENDENTS GET, which is the half that makes the
 * mechanism worth anything — and, for exactly one phase, the half that says core
 * has STEPPED ASIDE rather than won the race.
 *
 * Core provides `deliveries` nowhere, so there is exactly one candidate and the
 * question is whether the HAND-OVER keeps the keying: the offering row writes
 * one provision, and every consumer must be handed its own view of it, stamped
 * with its own word. This case reads the door on the far side to say so.
 */
test("the door a plugin stands behind is the door its dependents are handed", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const seen: Array<string> = []
    const plugins = yield* runtime()
    yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "chat",
        needs: [Offers],
        apply: Effect.gen(function*() {
          yield* (yield* Offers).offer(Deliveries, (who) => ({
            // STAMPED BY THE OFFERING ROW'S PROVISION with the word the registry
            // bound the CONSUMER under — the keying survives the hand-over,
            // which is the property that would be worth nothing if it did not.
            reaches: () => true,
            reached: Effect.void,
            scopes: () => [{ agent: "a", session: "s", pick: `${who}.olai`, current: () => true }],

            deliver: () => Effect.void,
              notify: () => Effect.void,
          }))
        }),
      }),
    )
    const looking = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "kolu",
        needs: [Deliveries],
        apply: Effect.gen(function*() {
          for (const scope of (yield* Deliveries).scopes()) seen.push(String(scope.pick))
        }),
      }),
    )
    expect((yield* looking.report).state).toBe("running")
    expect(seen).toEqual(["kolu.olai"])
  })))
})

/**
 * A DOOR GOES WHEN THE ROW BEHIND IT GOES, and everything that named it goes
 * `waiting` — the cascade the whole arrangement is bought with, and the one a
 * reader should be able to see happen rather than take on trust.
 *
 * There is no undo written anywhere for this: the offer is an `acquireRelease` on
 * the offering plugin's own scope, so disposing it revokes the standing, and
 * revoking a service unloads every fiber that named it. `waiting` and not
 * `failed` is the whole distinction — nothing went wrong, there is simply nobody
 * behind the door, which is exactly what a serve started with a policy selecting only kolu
 * looks like.
 */
test("a plugin that unloads takes its door with it, and its dependents go waiting", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const standing = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "chat",
        needs: [Offers],
        apply: Effect.gen(function*() {
          yield* (yield* Offers).offer(Watching, () => ({ subscribe: () => Effect.void }))
        }),
      }),
    )
    const mirror = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "spaces",
        needs: [Watching],
        apply: Effect.gen(function*() {
          yield* (yield* Watching).subscribe(() => Effect.void)
        }),
      }),
    )
    expect((yield* mirror.report).state).toBe("running")

    yield* standing.dispose
    expect((yield* mirror.report).state).toBe("waiting")
  })))
})

/**
 * ...AND A ROW THAT COMES BACK STANDS BEHIND ITS DOOR AGAIN, which is the claim's
 * own half of the same sentence.
 *
 * The claim is released by the finalizer that runs on the way out, and
 * `Registry.claim` reads the table at the moment the claim TAKES rather than
 * where it was written — so a plugin re-applying after its own unwind finds the
 * key free. A snapshot taken at the call would refuse a plugin the entry it had
 * just given back, and that failure looks exactly like a genuine collision on
 * every channel there is.
 */
test("a plugin that comes back stands behind its door again", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const chat = definePlugin({
      name: "chat",
      needs: [Offers],
      apply: Effect.gen(function*() {
        yield* (yield* Offers).offer(Watching, () => ({ subscribe: () => Effect.void }))
      }),
    })
    const first = yield* mountPlugin(plugins.host, chat)
    expect((yield* first.report).state).toBe("running")
    yield* first.dispose

    const again = yield* mountPlugin(plugins.host, chat)
    const [state, fault] = yield* rowOf(again)
    expect([state, fault]).toEqual(["running", ""])

    // ...and a dependent mounted after the return is running against the SECOND
    // standing, so the case is not passing over a claim nobody re-took.
    const mirror = yield* mountPlugin(
      plugins.host,
      definePlugin({
        name: "spaces",
        needs: [Watching],
        apply: Effect.gen(function*() {
          yield* (yield* Watching).subscribe(() => Effect.void)
        }),
      }),
    )
    expect((yield* mirror.report).state).toBe("running")
  })))
})

test("offer preserves a lifecycle defect when the service already has an owner", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    let escaped: Effect.Effect<void, never, Scope.Scope> = Effect.void
    yield* mountPlugin(plugins.host, definePlugin({ name: "chat", needs: [Offers], apply: Effect.gen(function*() {
      const offers = yield* Offers
      escaped = offers.offer(Watching, () => ({ subscribe: () => Effect.void }))
      yield* escaped
    }) }))
    // The same capability used outside the activation is a lifecycle error,
    // even though its first offer still owns the key.
    const fault = yield* escaped.pipe(
      Effect.as("unexpected success"),
      Effect.catchCause((cause) => Effect.succeed(String(Cause.squash(cause)))),
    )
    expect(fault).toBe("Error: effect-cordis: offer requires a plugin activation")
    expect([...plugins.offers()]).toEqual([["watching", "chat"]])
  })))
})

test("plugin-owned keys wait, activate, unwind before their provider, and use its replacement", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const Fleet = serviceTag<{ read: () => string }>("fleet-source.fleet")
    const seen: Array<string> = []
    const mirror = yield* mountPlugin(plugins.host, definePlugin({
      name: "mirror", needs: [Fleet], apply: Effect.gen(function*() {
        const fleet = yield* Fleet
        seen.push(fleet.read())
        yield* Effect.addFinalizer(() => Effect.gen(function*() {
          yield* Effect.sleep("5 millis")
          seen.push(`release:${fleet.read()}`)
        }))
      }),
    }))
    expect(yield* mirror.report).toEqual({ state: "waiting", missing: ["fleet-source.fleet"] })
    const provider = (version: string) => definePlugin({
      name: "fleet-source", needs: [Offers], apply: Effect.gen(function*() {
        let alive = true
        yield* Effect.addFinalizer(() => Effect.sync(() => { alive = false; seen.push(`closed:${version}`) }))
        yield* (yield* Offers).own("fleet", (consumer) => ({
          read: () => { expect(alive).toBe(true); return `${version}:${consumer}` },
        }))
      }),
    })
    const first = yield* mountPlugin(plugins.host, provider("v1"))
    expect((yield* mirror.report).state).toBe("running")
    expect([...plugins.offers()]).toEqual([["fleet-source.fleet", "fleet-source"]])
    yield* first.dispose
    expect((yield* mirror.report).state).toBe("waiting")
    expect([...plugins.offers()]).toEqual([])
    expect(seen).toEqual(["v1:mirror", "release:v1:mirror", "closed:v1"])
    const second = yield* mountPlugin(plugins.host, provider("v2"))
    expect((yield* mirror.report).state).toBe("running")
    expect(seen.at(-1)).toBe("v2:mirror")
    yield* second.dispose
  })))
})

for (const [name, word] of [["source", ""], ["source", "other.fleet"], ["source.other", "fleet"], ["source", "Fleet"], ["source", "../vault"]]) {
  test(`invalid plugin service segments are refused: ${name}/${word}`, async () => {
    await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
      const plugins = yield* runtime()
      const row = yield* mountPlugin(plugins.host, definePlugin({
        name: name!, needs: [Offers], apply: Effect.gen(function*() {
          yield* (yield* Offers).own(word!, () => ({}))
        }),
      }))
      expect((yield* row.report).state).toBe("failed")
      expect([...plugins.offers()]).toEqual([])
    })))
  })
}

test("a failed plugin-owned offer never activates its consumer and releases its claim", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const Key = serviceTag<{ version: number }>("source.value")
    const seen: Array<number> = []
    const consumer = yield* mountPlugin(plugins.host, definePlugin({
      name: "consumer", needs: [Key], apply: Effect.gen(function*() { seen.push((yield* Key).version) }),
    }))
    for (const duplicate of [false, true]) {
      const failed = yield* mountPlugin(plugins.host, definePlugin({
        name: "source", needs: [Offers], apply: Effect.gen(function*() {
          const offers = yield* Offers
          yield* offers.own("value", () => ({ version: 1 }))
          if (duplicate) yield* offers.own("value", () => ({ version: 2 }))
          else yield* Effect.die("initialization failed")
        }),
      }))
      expect((yield* failed.report).state).toBe("failed")
      expect((yield* consumer.report).state).toBe("waiting")
      expect(seen).toEqual([])
      expect([...plugins.offers()]).toEqual([])
      yield* failed.dispose
    }
    yield* mountPlugin(plugins.host, definePlugin({
      name: "source", needs: [Offers], apply: Effect.gen(function*() {
        yield* (yield* Offers).own("value", () => ({ version: 3 }))
      }),
    }))
    expect((yield* consumer.report).state).toBe("running")
    expect(seen).toEqual([3])
  })))
})

test("equal local words in different plugins stay distinct and cannot shadow core", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    for (const name of ["one", "two"]) {
      yield* mountPlugin(plugins.host, definePlugin({
        name, needs: [Offers], apply: Effect.gen(function*() {
          yield* (yield* Offers).own("vault", () => ({ owner: name }))
        }),
      }))
    }
    const One = serviceTag<{ owner: string }>("one.vault")
    const Two = serviceTag<{ owner: string }>("two.vault")
    const reader = yield* mountPlugin(plugins.host, definePlugin({
      name: "reader", needs: [One, Two, Vault], apply: Effect.gen(function*() {
        expect((yield* One).owner).toBe("one")
        expect((yield* Two).owner).toBe("two")
        expect((yield* Vault).served).toBe("/tmp/x")
      }),
    }))
    expect((yield* reader.report).state).toBe("running")
    expect([...plugins.offers()]).toEqual([["one.vault", "one"], ["two.vault", "two"]])
  })))
})

test("discovery follows plugin-owned offers without publishing internal core doors", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    expect(plugins.serviceKeys()).toEqual([...SERVICE_KEYS].sort())
    const provider = yield* mountPlugin(plugins.host, definePlugin({
      name: "alternative", needs: [Offers], apply: Effect.gen(function*() {
        const offers = yield* Offers
        yield* offers.offer(Ledger, () => ({
          wrote: () => {}, whyWaiting: () => Effect.succeed(""),
          record: () => Effect.void, push: Effect.void, resume: Effect.void,
          hold: Effect.void, waiting: Effect.succeed([]),
        }))
        yield* offers.own("history", () => ({}))
      }),
    }))
    expect((yield* provider.report).state).toBe("running")
    expect([...plugins.offers()]).toEqual([["ledger", "alternative"], ["alternative.history", "alternative"]])
    expect(plugins.serviceKeys()).toEqual([...SERVICE_KEYS, "alternative.history"].sort())
    yield* provider.dispose
    expect(plugins.serviceKeys()).toEqual([...SERVICE_KEYS].sort())
  })))
})

test("a late vault subscriber replays the published reading before receiving the next one", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const events = vaultEvents("/tmp")
    yield* events.published("first")
    const replaying = yield* Deferred.make<void>()
    const continueReplay = yield* Deferred.make<void>()
    const seen: string[] = []
    const listener = yield* Effect.forkScoped(events.door("late").revision((value: string) =>
      Effect.gen(function*() {
        seen.push(value)
        if (value === "first") {
          yield* Deferred.succeed(replaying, undefined)
          yield* Deferred.await(continueReplay)
        }
        seen.push(`${value} done`)
      })))
    yield* Deferred.await(replaying)
    const publish = yield* Effect.forkScoped(events.published("second"))
    yield* Effect.yieldNow
    expect(seen).toEqual(["first"])
    yield* Deferred.succeed(continueReplay, undefined)
    yield* Fiber.join(listener)
    yield* Fiber.join(publish)
    expect(seen).toEqual(["first", "first done", "second", "second done"])
  }))))

test("browser declarations are scoped discovery, not server provisions", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const Viewer = serviceTag<{}>("source.viewer")
    const consumer = yield* mountPlugin(plugins.host, definePlugin({
      name: "consumer", needs: [Viewer], apply: Effect.void,
    }))
    const provider = yield* mountPlugin(plugins.host, definePlugin({
      name: "source", needs: [Offers], apply: Effect.gen(function*() {
        yield* (yield* Offers).browser(["viewer"])
      }),
    }))
    expect(plugins.browserKeys()).toEqual(["source.viewer"])
    expect(plugins.serviceKeys()).not.toContain("source.viewer")
    expect((yield* consumer.report).state).toBe("waiting")
    yield* provider.dispose
    expect(plugins.browserKeys()).toEqual([])
  })))
})

for (const words of [["viewer", "viewer"], ["viewer", "other.viewer"]]) {
  test(`invalid browser declarations roll back: ${words.join(", ")}`, async () => {
    await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
      const plugins = yield* runtime()
      const row = yield* mountPlugin(plugins.host, definePlugin({
        name: "source", needs: [Offers], apply: Effect.gen(function*() {
          yield* (yield* Offers).browser(words)
        }),
      }))
      expect((yield* row.report).state).toBe("failed")
      expect(plugins.browserKeys()).toEqual([])
    })))
  })
}

test("a synchronous replay failure cannot prevent later subscribers or publications", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const events = vaultEvents("/tmp")
    yield* events.published("first")
    yield* events.door("thrower").revision(() => { throw new Error("nope") })
    const seen: string[] = []
    yield* events.door("neighbour").revision((value: string) => Effect.sync(() => { seen.push(value) }))
    yield* events.published("second")
    expect(seen).toEqual(["first", "second"])
  }))))

test("the vault Inbox registry reads absence, owns updates, and withdraws with its provider", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const vault = vaultEvents("/tmp")
    const reader = vault.door("chat").inbox
    const seen: Array<string | null> = []
    expect(reader.current()).toBeNull()
    yield* reader.changed(file => Effect.sync(() => { seen.push(file) }))
    const release = yield* Deferred.make<void>()
    const registered = yield* Deferred.make<void>()
    const provider = yield* Effect.forkScoped(Effect.scoped(Effect.gen(function*() {
      const update = yield* vault.door("capture").inbox.register("Inbox.olai")
      yield* update("notes/Inbox.olai")
      yield* Deferred.succeed(registered, undefined)
      yield* Deferred.await(release)
    })))
    yield* Deferred.await(registered)
    expect(reader.current()).toBe("notes/Inbox.olai")
    yield* Deferred.succeed(release, undefined)
    yield* Fiber.join(provider)
    expect(reader.current()).toBeNull()
    expect(seen).toEqual([null, "Inbox.olai", "notes/Inbox.olai", null])
    yield* Effect.scoped(vault.door("capture-again").inbox.register("Inbox.olai"))
    expect(reader.current()).toBeNull()
  }))))

test("the configuration broker follows a reader through absence, a revision and its return", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const seen = yield* Queue.unbounded<Configuration | undefined>()
    yield* mountPlugin(plugins.host, definePlugin({
      name: "follower",
      needs: [ConfigurationWatch],
      apply: Effect.gen(function*() {
        const watch = yield* ConfigurationWatch
        yield* Effect.forkScoped(Stream.runForEach(watch.changes, (value) => Queue.offer(seen, value)))
      }),
    }))
    // NO READER AT ALL: the broker answers absence rather than holding the
    // follower PENDING, which is the whole reason it exists.
    expect(yield* Queue.take(seen)).toBeUndefined()

    const row = (commit: string): Configuration => ({
      revision: 1,
      rows: new Map([["git", { config: { commit, push: "off" }, values: [] }]]),
    })
    let current = row("auto")
    let publish: ((next: Configuration) => Effect.Effect<void>) | undefined
    const reader = (initial: Configuration) => definePlugin({
      name: "settings",
      needs: [Offers],
      apply: Effect.gen(function*() {
        current = initial
        const ref = yield* SubscriptionRef.make(initial)
        yield* (yield* Offers).offer(ConfigurationSource, () => ({
          current: () => current,
          changes: SubscriptionRef.changes(ref),
        }))
        publish = (next) => Effect.suspend(() => {
          current = next
          return SubscriptionRef.set(ref, next)
        })
      }),
    })

    const first = yield* mountPlugin(plugins.host, reader(row("auto")))
    expect((yield* Queue.take(seen))?.rows.get("git")?.config.commit).toBe("auto")
    // A revision on the reader reaches the follower as a value.
    yield* publish!(row("manual"))
    expect((yield* Queue.take(seen))?.rows.get("git")?.config.commit).toBe("manual")
    // ...AND THE READER LEAVING IS `undefined`, not a wait and not a default.
    yield* first.dispose
    expect(yield* Queue.take(seen)).toBeUndefined()
    // A RETURNING reader delivers its value WITHOUT a further revision, which is
    // what makes the absence safe for a follower that keeps its last value.
    yield* mountPlugin(plugins.host, reader(row("off")))
    expect((yield* Queue.take(seen))?.rows.get("git")?.config.commit).toBe("off")
  }))))

test("every plugin is told the computer's name the root was given, and a root given none says localhost", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const told: Array<string> = []
    const asker = (name: string) => definePlugin({
      name,
      needs: [Machine],
      apply: Effect.gen(function*() {
        told.push((yield* Machine).name)
      }),
    })
    const named = yield* runtime({ machine: "kitchen-laptop" })
    yield* mountPlugin(named.host, asker("first"))
    yield* mountPlugin(named.host, asker("second"))
    const bare = yield* runtime()
    yield* mountPlugin(bare.host, asker("third"))
    expect(told).toEqual(["kitchen-laptop", "kitchen-laptop", "localhost"])
  }))))

test("the conversation broker says chat going and coming, each as its own value", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const seen = yield* Queue.unbounded<"door" | "none">()
    yield* mountPlugin(plugins.host, definePlugin({
      name: "follower",
      needs: [ConversationsWatch],
      apply: Effect.gen(function*() {
        const watch = yield* ConversationsWatch
        yield* Effect.forkScoped(Stream.runForEach(watch.changes, (door) => Queue.offer(seen, door === undefined ? "none" : "door")))
      }),
    }))
    // No chat at all: the stream starts with the absence, not a wait.
    expect(yield* Queue.take(seen)).toBe("none")
    const chat = definePlugin({
      name: "chat",
      needs: [Offers],
      apply: Effect.gen(function*() {
        yield* (yield* Offers).offer(Conversations, () => ({ engines: () => [] }) as unknown as Conversations)
      }),
    })
    const first = yield* mountPlugin(plugins.host, chat)
    expect(yield* Queue.take(seen)).toBe("door")
    // CHAT OFF AND ON AGAIN with nothing read between: two values, so a
    // follower holding a turn across it learns that the provider went.
    yield* first.dispose
    yield* mountPlugin(plugins.host, chat)
    expect(yield* Queue.take(seen)).toBe("none")
    expect(yield* Queue.take(seen)).toBe("door")
  }))))

test("the delivery broker answers nothing while chat is off, the door while it stands, and gates it on the asker", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    let watch: DeliveriesWatch | undefined
    const asker = yield* mountPlugin(plugins.host, definePlugin({
      name: "asker",
      needs: [DeliveriesWatch],
      apply: Effect.gen(function*() { watch = yield* DeliveriesWatch }),
    }))
    // No chat at all: an answer, not a wait — the asker is running.
    expect((yield* rowOf(asker))[0]).toBe("running")
    expect(watch!.current()).toBeUndefined()
    const asked: Array<{ readonly who: string; readonly here: boolean }> = []
    const chat = definePlugin({
      name: "chat",
      needs: [Offers],
      apply: Effect.gen(function*() {
        yield* (yield* Offers).offer(Deliveries, (who, lifetime) => {
          asked.push({ who, here: lifetime?.current() ?? false })
          return { reaches: () => true, reached: Effect.void, scopes: () => [], deliver: () => Effect.void, notify: () => Effect.void }
        })
      }),
    })
    const first = yield* mountPlugin(plugins.host, chat)
    expect(watch!.current()).toBeDefined()
    // The asker's own word and lifetime reached the provider.
    expect(asked.at(-1)).toEqual({ who: "asker", here: true })
    yield* first.dispose
    expect(watch!.current()).toBeUndefined()
  }))))

/** A DOOR THAT DOES NOT REACH CONVERSATIONS YET is the capability missing: the
 *  broker hands it out from the moment it does, and `changes` says when. */
test("the delivery broker hands out a door only once it reaches conversations, and says so as a change", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    let watch: DeliveriesWatch | undefined
    yield* mountPlugin(plugins.host, definePlugin({
      name: "asker",
      needs: [DeliveriesWatch],
      apply: Effect.gen(function*() { watch = yield* DeliveriesWatch }),
    }))
    const seen = yield* Queue.unbounded<"door" | "none">()
    yield* Effect.forkScoped(Stream.runForEach(watch!.changes, (door) => Queue.offer(seen, door === undefined ? "none" : "door")))
    expect(yield* Queue.take(seen)).toBe("none")
    const built = yield* Deferred.make<void>()
    const chat = definePlugin({
      name: "chat",
      needs: [Offers],
      apply: Effect.gen(function*() {
        yield* (yield* Offers).offer(Deliveries, () => ({
          reaches: () => Deferred.isDoneUnsafe(built),
          reached: Deferred.await(built),
          scopes: () => [],
          deliver: () => Effect.void,
          notify: () => Effect.void,
        }))
      }),
    })
    const first = yield* mountPlugin(plugins.host, chat)
    // Standing, still starting: no door, and no second "none" either.
    expect(watch!.current()).toBeUndefined()
    yield* Deferred.succeed(built, undefined)
    expect(yield* Queue.take(seen)).toBe("door")
    expect(watch!.current()).toBeDefined()
    yield* first.dispose
    expect(yield* Queue.take(seen)).toBe("none")
    expect(watch!.current()).toBeUndefined()
  }))))

/**
 * WHAT IS WAITING, as a reader sees it: each source stamped with the plugin
 * that handed it in, in `order` and then bundle order, and a pulse when one
 * arrives, says it changed, or leaves with its plugin.
 */
test("an attention source is stamped, ordered, pulses, and leaves with its plugin", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const RANK: Record<string, number> = { journal: 0, chat: 1, letters: 2 }
    const plugins = yield* runtime({ rank: (plugin) => RANK[plugin] ?? 99 })
    let attention: Attention | undefined
    yield* mountPlugin(plugins.host, definePlugin({
      name: "now", needs: [Attention], apply: Effect.gen(function*() { attention = yield* Attention }),
    }))
    const pulses = yield* Queue.unbounded<void>()
    yield* Effect.forkScoped(Stream.runForEach(attention!.changes, () => Queue.offer(pulses, undefined)))
    yield* Queue.take(pulses)
    const changes: Record<string, Effect.Effect<void>> = {}
    const source = (name: string, order: number, label: string) => definePlugin({
      name, needs: [Attention], apply: Effect.gen(function*() {
        const { changed } = yield* (yield* Attention).register({
          said: name, order, read: (day) => Effect.succeed({ items: [{ id: "a", label: `${label} ${day}` }] }),
        })
        changes[name] = changed
      }),
    })
    const letters = yield* mountPlugin(plugins.host, source("letters", 10, "unread"))
    yield* Queue.take(pulses)
    yield* mountPlugin(plugins.host, source("chat", 10, "waiting"))
    yield* Queue.take(pulses)
    yield* mountPlugin(plugins.host, source("journal", 20, "late"))
    yield* Queue.take(pulses)
    // Lower `order` first; equal orders in bundle order, not arrival order.
    expect(attention!.current().map((one) => [one.plugin, one.said])).toEqual([["chat", "chat"], ["letters", "letters"], ["journal", "journal"]])
    const held = attention!.current().find((one) => one.plugin === "letters")!
    expect((yield* held.read("2026-08-12")).items.map((item) => item.label)).toEqual(["unread 2026-08-12"])
    // A source saying it changed is a pulse, and the table is the same.
    yield* changes.letters!
    yield* Queue.take(pulses)
    expect(attention!.current().length).toBe(3)
    // Its plugin leaving takes the source out, and a reading of the copy a
    // reader still holds answers nothing.
    yield* letters.dispose
    yield* Queue.take(pulses)
    expect(attention!.current().map((one) => one.plugin)).toEqual(["chat", "journal"])
    expect((yield* held.read("2026-08-12")).items).toEqual([])
  }))))

test("a plugin's second attention source is refused in words that say so", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    let attention: Attention | undefined
    const twice = yield* mountPlugin(plugins.host, definePlugin({
      name: "letters", needs: [Attention], apply: Effect.gen(function*() {
        attention = yield* Attention
        const reading = { said: "Letters", order: 1, read: () => Effect.succeed({ items: [] }) }
        yield* attention.register(reading)
        yield* attention.register({ ...reading, said: "Letters again" })
      }),
    }))
    const [state, fault] = yield* rowOf(twice)
    expect(state).toBe("failed")
    expect(fault).toContain("registered a second attention source")
  }))))

/** A PLUGIN MAY HAND IN SEVERAL NAMED LISTS: each is its own entry, keyed
 *  `<plugin>.<list>`, beside the plugin's unnamed one keyed by its name. */
const lists = (body: (attention: Attention) => Effect.Effect<void, never, Scope.Scope>) => definePlugin({
  name: "home", needs: [Attention], apply: Effect.gen(function*() { yield* body(yield* Attention) }),
})
const listOf = (list: string | undefined, said: string, order: number) => ({
  ...(list === undefined ? {} : { list }), said, order, read: () => Effect.succeed({ items: [{ id: "a", label: said }] }),
})
const readerOf = (plugins: { readonly host: Parameters<typeof mountPlugin>[0] }) => Effect.gen(function*() {
  let attention: Attention | undefined
  yield* mountPlugin(plugins.host, definePlugin({
    name: "now", needs: [Attention], apply: Effect.gen(function*() { attention = yield* Attention }),
  }))
  return attention!
})

test("a plugin's named lists are each in the table, keyed and ordered, beside its unnamed one", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const attention = yield* readerOf(plugins)
    yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      yield* door.register(listOf("calendar", "Calendar", 30))
      yield* door.register(listOf(undefined, "Home", 5))
      yield* door.register(listOf("bins", "Bins", 10))
    })))
    expect(attention.current().map((one) => [one.key, one.plugin, one.said])).toEqual([
      ["home", "home", "Home"], ["home.bins", "home", "Bins"], ["home.calendar", "home", "Calendar"],
    ])
  }))))

test("a list name used twice, or outside the grammar, is refused in words that say which", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const twice = yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      yield* door.register(listOf("bins", "Bins", 10))
      yield* door.register(listOf("bins", "Bins again", 10))
    })))
    const [twiceState, twiceFault] = yield* rowOf(twice)
    expect(twiceState).toBe("failed")
    expect(twiceFault).toContain(`registered the attention list "bins" twice`)
    const plugins2 = yield* runtime()
    const badly = yield* mountPlugin(plugins2.host, lists((door) => Effect.asVoid(door.register(listOf("Bins!", "Bins", 10)))))
    const [badState, badFault] = yield* rowOf(badly)
    expect(badState).toBe("failed")
    expect(badFault).toContain(`named an attention list "Bins!"`)
  }))))

test("one list's change is one pulse, and one list leaving leaves the plugin's others", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const attention = yield* readerOf(plugins)
    const pulses = yield* Queue.unbounded<void>()
    yield* Effect.forkScoped(Stream.runForEach(attention.changes, () => Queue.offer(pulses, undefined)))
    yield* Queue.take(pulses)
    let bins: Effect.Effect<void> | undefined
    let calendar: Scope.Closeable | undefined
    yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      bins = (yield* door.register(listOf("bins", "Bins", 10))).changed
      calendar = yield* Scope.make()
      yield* Scope.provide(calendar)(door.register(listOf("calendar", "Calendar", 30)))
    })))
    while (attention.current().length < 2) yield* Queue.take(pulses)
    expect(attention.current().map((one) => one.key)).toEqual(["home.bins", "home.calendar"])
    // A fresh subscriber's first pulse, then exactly the one `changed` said.
    const after = yield* Queue.unbounded<void>()
    yield* Effect.forkScoped(Stream.runForEach(attention.changes, () => Queue.offer(after, undefined)))
    yield* Queue.take(after)
    yield* bins!
    yield* Queue.take(after)
    expect(attention.current().map((one) => one.key)).toEqual(["home.bins", "home.calendar"])
    yield* Scope.close(calendar!, Exit.void)
    yield* Queue.take(after)
    expect(attention.current().map((one) => one.key)).toEqual(["home.bins"])
  }))))

/** WHICH LIST MOVED: each entry counts the `changed` its own registration
 *  said, so a reader that saw a bare pulse can tell which list to read again,
 *  and two said between its reads are both seen. */
test("a list's count moves only when it says changed, every time, and a list registered again starts from zero", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const attention = yield* readerOf(plugins)
    let held: Attention | undefined
    let bins: Effect.Effect<void> | undefined
    let calendar: Scope.Closeable | undefined
    yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      held = door
      bins = (yield* door.register(listOf("bins", "Bins", 10))).changed
      calendar = yield* Scope.make()
      yield* Scope.provide(calendar)(door.register(listOf("calendar", "Calendar", 30)))
    })))
    const entry = (key: string) => attention.current().find((one) => one.key === key)!
    const first = entry("home.calendar")
    expect([entry("home.bins").moved(), first.moved()]).toEqual([0, 0])
    yield* bins!
    yield* bins!
    expect([entry("home.bins").moved(), first.moved()]).toEqual([2, 0])
    // The calendar list leaves and is handed in again: another entry, from zero.
    yield* Scope.close(calendar!, Exit.void)
    const later = yield* Scope.make()
    const { changed } = yield* Scope.provide(later)(held!.register(listOf("calendar", "Calendar", 30)))
    const second = entry("home.calendar")
    expect(second).not.toBe(first)
    expect(second.moved()).toBe(0)
    yield* changed
    expect([second.moved(), first.moved(), entry("home.bins").moved()]).toEqual([1, 0, 2])
  }))))

/** A LIST'S OWN PART reaches its entry under the same gate as its reading: a
 *  list without one has none, one that dies answers nothing, and a part asked
 *  after its registration closed answers nothing. */
test("a list's whole reaches its entry, and a list without one has none", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const attention = yield* readerOf(plugins)
    yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      yield* door.register({ ...listOf("agenda", "Agenda", 10), whole: (day) => Effect.succeed({ said: `agenda ${day}` }) })
      yield* door.register(listOf("bins", "Bins", 20))
    })))
    const entry = (key: string) => attention.current().find((one) => one.key === key)!
    expect(entry("home.bins").whole).toBeUndefined()
    const whole = entry("home.agenda").whole
    expect(whole).toBeDefined()
    if (whole === undefined) return
    expect(yield* whole("2026-08-12")).toEqual({ said: "agenda 2026-08-12" })
  }))))

test("a whole that dies answers nothing, and a whole asked after its scope closed answers nothing", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const attention = yield* readerOf(plugins)
    let suite: Scope.Closeable | undefined
    yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      yield* door.register({ ...listOf("broken", "Broken", 10), whole: () => Effect.die(new Error("the whole list broke")) })
      suite = yield* Scope.make()
      yield* Scope.provide(suite)(door.register({ ...listOf("agenda", "Agenda", 20), whole: (day) => Effect.succeed({ said: day }) }))
    })))
    const entry = (key: string) => attention.current().find((one) => one.key === key)!
    const broken = entry("home.broken").whole
    const agenda = entry("home.agenda").whole
    expect(broken).toBeDefined()
    expect(agenda).toBeDefined()
    if (broken === undefined || agenda === undefined) return
    expect(yield* broken("2026-08-12")).toBeUndefined()
    expect(yield* agenda("2026-08-12")).toEqual({ said: "2026-08-12" })
    yield* Scope.close(suite!, Exit.void)
    expect(yield* agenda("2026-08-12")).toBeUndefined()
  }))))

test("the read tools and the person's acts a list names reach its entry", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const attention = yield* readerOf(plugins)
    yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      yield* door.register({
        ...listOf("mail", "Mail", 10),
        tools: ["mail_search", "mail_thread"],
        acts: ["mail_archive"],
      })
      yield* door.register(listOf("bins", "Bins", 20))
    })))
    expect(attention.current().map((one) => [one.key, one.tools, one.acts])).toEqual([
      ["home.mail", ["mail_search", "mail_thread"], ["mail_archive"]], ["home.bins", undefined, undefined],
    ])
  }))))

/** A LIST THAT BROKE ITS CONTRACT is told, not hidden: a read that dies or
 *  answers no list of items is one notice line, which is not "nothing is
 *  waiting". A read cut because its plugin is stopping answers no line: that
 *  list is leaving. */
test("a read that dies, or answers no list of items, is one notice line; a read cut by its plugin stopping answers none", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime()
    const attention = yield* readerOf(plugins)
    const started = yield* Deferred.make<void>()
    const home = yield* mountPlugin(plugins.host, lists((door) => Effect.gen(function*() {
      yield* door.register({ list: "bins", said: "Bins", order: 10, read: () => Effect.die(new Error("the bin feed broke")) })
      yield* door.register({ list: "post", said: "Post", order: 20, read: () => Effect.succeed({} as never) })
      yield* door.register({ list: "calendar", said: "Calendar", order: 30, read: () => Effect.andThen(Deferred.succeed(started, undefined), Effect.never) })
    })))
    const entry = (key: string) => attention.current().find((one) => one.key === key)!
    const notice = (said: string): ReadonlyArray<AttentionItem> => [{ id: "unread", label: `olai could not read ${said} just now, and tries again by itself.`, tone: "notice" }]
    expect((yield* entry("home.bins").read("2026-08-12")).items).toEqual(notice("Bins"))
    expect((yield* entry("home.post").read("2026-08-12")).items).toEqual(notice("Post"))
    const calendar = entry("home.calendar")
    const reading = yield* Effect.forkScoped(calendar.read("2026-08-12"))
    yield* Deferred.await(started)
    yield* home.dispose
    expect((yield* Fiber.join(reading)).items).toEqual([])
  }))))

/**
 * THE WORD A ROW HAD reaches the runtime as data, beside its rank: a root with
 * no bundle answers every word as itself, and a root with one maps only the
 * words its rows had.
 */
test("the bundle's current word is the identity by default and the config's function when given", async () => {
  const read = (config: Partial<PluginsConfig>) => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const plugins = yield* runtime(config)
    let bundle: Bundle | undefined
    yield* mountPlugin(plugins.host, definePlugin({ name: "probe", needs: [Bundle], apply: Effect.gen(function*() { bundle = yield* Bundle }) }))
    return [bundle!.current("dashboard"), bundle!.current("journal")]
  })))
  expect(await read({})).toEqual(["dashboard", "journal"])
  expect(await read({ current: (word) => word === "dashboard" ? "now" : word })).toEqual(["now", "journal"])
})

/**
 * WHICH PLUGINS THIS BUILD HAS, and which this SERVE runs — the two lists as
 * one value, because a file’s requested row selection can differ from what the runtime
 * can mount and a browser that held only one of them could not draw it.
 *
 * ## Why this is CORE'S member and not a plugin's
 *
 * A disabled plugin is ABSENT FROM THE RECORD (`@olai/plugin-api`'s README): no
 * sibling surface is composed, no tag is minted, no handler is bound, no expose
 * row is granted, and the wire carries no `surface/<name>/` at all. So the one
 * member that could answer *is kolu running* is the member kolu does not have
 * when the answer is no. The question outlives its subject, which is exactly
 * what makes it core's — the same way core owns what git policy is in force
 * rather than asking the repository.
 *
 * The alternative that lost is a `running` cell contributed by each plugin,
 * always composed and hollow when off. That is the arrangement the extraction
 * RETIRED (`@olai/server`'s `runtime.ts`, on `wiring.plugins: null`): a member
 * that is present-and-empty cannot be told apart from a member that is present
 * and has nothing to say, and it would put a tag on the wire for a plugin whose
 * whole promise is that it puts none there.
 *
 * ## A CELL, and read-only
 *
 * One value about the served INSTANCE rather than about any file in it — the
 * shape `manifest` and `git` already are. It is seeded at the composition root,
 * out of the policy reading and the rows, and REPUBLISHED from every re-compose
 * (`@olai/server`'s `runtime.ts`): a plugin is a fiber, so a register or a
 * dispose moves the roster and the word on a row is read live.
 *
 * It therefore has both of the things it was once documented as needing
 * neither of. A CONNECTOR, because a cell that is only seeded goes on saying
 * the initial policy while rows change state underneath it — the connector
 * hands the cell to the runtime and `recompose` is the one clock that moves it.
 * And an `equals` ({@link sameRoster}): a republish used to be a thing that
 * never happened, so a comparator would have been dead weight with a comment
 * explaining why it was there. The fiber ended that, and the TAB following the
 * roster made it load-bearing — an identical republish costs a `redial` and a
 * rebuilt page unless something says the two rosters are one. {@link
 * sameRoster} carries the whole of that argument.
 *
 * ## STILL READ-ONLY, and the panel is no longer frozen
 *
 * Reading a roster and requesting an enablement change are separate doors.
 * The root exposes `plugins.set` as a browser procedure,
 * and this cell still carries no write verb, because the two are about different
 * things: a flip is an ACT with a subject and a refusal, and what comes back
 * from it is this cell moving. A `set` on the cell would be "make the roster say
 * this", which is a browser telling a serve what its own fibers are doing.
 *
 * That is the arrangement `git` already has one member over — a cell that says
 * what git is doing, and procedures that ask it to do something — and it is why
 * the two names collide on purpose.
 *
 * WHAT A BROWSER DOES WITH IT is draw a row per plugin, with a switch, naming
 * what is in force and for how long (`@olai/web`'s `client/plugins/Panel.tsx`).
 *
 * ## NOTHING HERE SPELLS A PLUGIN'S NAME
 *
 * The names are DATA. They arrive from the registry at the composition root and
 * travel as strings; this file — a general one — declares that there ARE names
 * and knows none of them, which is the same fence `@olai/bundle`'s
 * `fence.test.ts` holds as an equality per package. A row is drawn by walking
 * what the cell carries, so a third plugin reaches the panel without a line of
 * this or of the panel moving.
 */

import { type Claims, fileKind } from "@olai/format"
import { Schema } from "effect"

/**
 * ONE PLUGIN THIS BUILD HAS, and whether this serve runs it.
 *
 * Both halves on one row rather than two lists — the built names and the
 * running names — because two lists are two things to keep in step and a name
 * in the second that is not in the first is a state nothing on screen could
 * draw. A row that says `false` is the row the panel exists for: a plugin left
 * out of the file’s row selection has no surface, no face and no probe, and an absent row
 * would be indistinguishable from a build that never had it.
 */
/** Secret readings have no value field on their wire arm. */
export const EnvironmentReading = Schema.Union([
  Schema.Struct({ key: Schema.String, kind: Schema.Literal("secret"), set: Schema.Boolean, says: Schema.String }),
  Schema.Struct({ key: Schema.String, kind: Schema.Literal("resource"), set: Schema.Boolean, says: Schema.String, value: Schema.optionalKey(Schema.String), source: Schema.optionalKey(Schema.Literal("wrapper")) }),
])

const PolicyControl = Schema.Union([
  // `other` is a typed value beside the list (`@olai/plugin-api/configuration`'s
  // `Control`); absent on every older serve and every closed list.
  Schema.Struct({ kind: Schema.Literal("choice"), options: Schema.Array(Schema.String), other: Schema.optionalKey(Schema.Struct({ expected: Schema.optionalKey(Schema.String) })) }),
  Schema.Struct({ kind: Schema.Literal("switch") }),
  Schema.Struct({ kind: Schema.Literal("number"), integer: Schema.Boolean, min: Schema.optionalKey(Schema.Number), max: Schema.optionalKey(Schema.Number) }),
  Schema.Struct({ kind: Schema.Literal("text"), expected: Schema.optionalKey(Schema.String) }),
])
const PolicyValue = Schema.Struct({
  key: Schema.String, value: Schema.Unknown, setBy: Schema.Literals(["vault", "default"]), says: Schema.String,
  // Old serves still decode; their readings remain read-only without metadata.
  control: Schema.optionalKey(PolicyControl),
  // A declaration that marks this leaf a preference draws it in the Preferences
  // panel; absent on every older serve and every unmarked leaf.
  preference: Schema.optionalKey(Schema.Boolean),
  problem: Schema.optionalKey(Schema.Struct({ raw: Schema.String, why: Schema.String })),
})

export const BuiltPlugin = Schema.Struct({
  /** The plugin's `name` — the namespace, the docs slug, the settings namespace
   *  takes and the label the row wears. One spelling, and this is it travelling
   *  (`@olai/plugin-api`'s `plugin.ts`). */
  name: Schema.String,
  /** Whether THIS serve composed it: its surface is on the wire, its faces are
   *  drawn, its probe ran, and a property declared with its kind is held to it.
   *  `false` is total absence rather than a degraded arm. */
  running: Schema.Boolean,
  /**
   * WHICH MOUNT OF THIS ROW THE ROSTER DESCRIBES — a count the server's
   * composition root owns and bumps at every `runtime.mount` of the row.
   *
   * A config change on a row that is not `configUpdates: "live"` restarts its
   * fiber and replaces its surface sibling; name, state and config can all come
   * back identical. Without this a tab keeps a wire whose subscriptions belong
   * to the dropped sibling and draws data it is no longer receiving.
   *
   * ABSENT on a row that is not running and on older serves; a tab reads
   * absence as 0, "this serve never told me about a mount". Optional so a new
   * tab can still decode an older roster.
   */
  generation: Schema.optionalKey(Schema.Number),
  /** Host selection only; browser activation is reported independently by each tab. */
  browserOnly: Schema.optional(Schema.Boolean),
  /**
   * WHY, IN ONE WORD — the seven states {@link pluginState} narrows to, and the
   * one thing `running` cannot say.
   *
   * A plugin is a fiber now, and `false` covers six different mornings:
   * file policy left it out, the BUILD leaves it out until somebody
   * asks, a PERSON turned it off at the panel, its `apply` DIED, it is still
   * waiting on a service that has not arrived, or — for a plugin the VAULT
   * defines — nobody has yet approved the version that is written down. Those
   * want six different
   * sentences under the row, and one of them wants an alarm — so the word
   * travels rather than being guessed at the far end from a boolean that has
   * already thrown the distinction away.
   *
   * `running` STAYS, and is not redundant: it is the boolean the tab follows
   * its roster by — which plugins to load a chunk for, dial, and mount a fiber
   * for (`@olai/web`'s `client/wire.ts`) — and that reading must not have to
   * know seven words to answer one question. The two cannot disagree: the
   * composition root writes `running` from what actually registered a sibling
   * and derives this from the same reading.
   *
   * A PLAIN STRING, and OPTIONAL, for the two reasons `wake` is: a tab left
   * open across a downgrade is talking to a serve that declares none, and a
   * serve may one day name an eighth word this build has never heard of. Neither
   * may fail the roster's DECODE, because the roster is what every plugin's
   * mount hangs off. {@link pluginState} is the one reading, and it answers an
   * absent or unknown word out of `running` — which is exactly what this field
   * refines and never contradicts.
   */
  state: Schema.optionalKey(Schema.String),
  /**
   * ...AND THE PLUGIN'S OWN WORDS, when its start died — verbatim, with core
   * composing nothing around them.
   *
   * Only on a row whose state is `failed`. The panel draws it under the row's
   * sentence and quotes it as the plugin's; a serve that failed a plugin with
   * no message to give sends none, and the row says a start failed without
   * inventing what it said. That is the same rule the delivery doors keep:
   * failure prose is the plugin's, and core's job is to carry it.
   */
  fault: Schema.optionalKey(Schema.String),
  /**
   * WHAT A `waiting` ROW IS SHORT OF — the service tags nobody is behind, by
   * the words this tree spells them with.
   *
   * The half of `waiting` that is worth reading. A row waits because it named a
   * service and no row offers it; a panel that says only *waiting for something
   * it needs* is telling a person that something is wrong and nothing about
   * what, on the one screen whose whole job is to say what to do next. Under
   * a policy selecting only kolu the answer is `deliveries`, and the answer to THAT is
   * "compose the chat row" — which is a sentence somebody can act on.
   *
   * CORE'S OWN VOCABULARY, unlike {@link fault}, which is why core names these
   * and composes no clause of that one: a tag is a key in this tree's table
   * rather than anybody's prose.
   *
   * OPTIONAL, for {@link state}'s two reasons: a serve too old to send it, and
   * a fiber PENDING with nothing named yet — a settle still in flight, where
   * naming nothing is the honest answer and an empty list would be a row
   * claiming to wait on no one.
   */
  missing: Schema.optionalKey(Schema.Array(Schema.String)),
  /**
   * WHICH ROWS GO `waiting` IF THIS ONE IS TURNED OFF — the other end of
   * {@link missing}, and the one thing a switch owes a person BEFORE it is
   * pressed.
   *
   * `missing` is a row saying what it is short of, after the fact. This is the
   * row that HAS what somebody else is short of, saying so while there is still
   * a decision to make: turning the chat row off takes the four doors it stands
   * behind with it, and every engine and both tenants name one. A panel that
   * drew a switch and let a person find that out afterwards would be a control
   * that hides its own blast radius.
   *
   * ## NAMES ROWS, where its counterpart names KEYS, and the asymmetry is exact
   *
   * `missing` may not name a plugin: which row WOULD provide a key is the
   * bundle's business, and a general package holding that answer would be
   * holding a list that can disagree with the fibers. This one names rows
   * because it is not answering that question — it is reporting a JOIN the
   * composition root made between two live readings, who stands behind what and
   * who names what, neither of which anybody keeps by hand.
   *
   * ## ONLY ON A RUNNING ROW, and ABSENT rather than empty
   *
   * A row that is off carries nobody: what it stood behind is already revoked,
   * and every row that named it is already `waiting` and already says so. And a
   * running row that nothing names sends nothing at all — an empty list would
   * be a row claiming to carry no one, which is a sentence, where absence is the
   * ordinary state of every plugin in this build but one.
   *
   * OPTIONAL, for {@link state}'s two reasons: a serve too old to send it, and a
   * roster whose decode may not fail, because every plugin's mount hangs off it.
   */
  carrying: Schema.optionalKey(Schema.Array(Schema.String)),
  /**
   * THE DOORBELL'S SENTENCE, when this plugin can wake a conversation — the
   * plugin's own words, travelling as data.
   *
   * The strip draws `<subject> · <from> <the file picker>`, and `<subject> · off`
   * where nothing is picked. Core writes no clause of it, which is why the
   * drawn half is three strings and not one: a sentence with a hole in it would
   * make core the author of everything around the hole. The fourth member is
   * not words at all — it is WHICH FILES the picker between those words may
   * offer, which is the plugin's fact for the same reason the words are.
   *
   * OPTIONAL, and that is load-bearing rather than tidy. A required field here
   * fails DECODE for a new client talking to an older server, and the roster's
   * failed arm is what the browser's subscribe licence is read out of — so one
   * missing key would take every plugin's mount down, not just this one's.
   * Absent is also the ordinary state: a plugin that wakes nobody declares
   * none.
   *
   * ONLY ON A ROW THAT IS RUNNING. The roster carries a row per BUILT plugin,
   * and a picker offered for a plugin this serve did not compose would store a
   * pick that nothing will ever read.
   */
  wake: Schema.optionalKey(Schema.Struct({
    subject: Schema.String,
    waiting: Schema.Struct({ one: Schema.String, many: Schema.String }),
  })),
  /**
   * THE ROW'S CONFIG, as data — what `olai.yml` and the CLI patch left on it.
   *
   * Core draws the values with no knowledge of any plugin's words. Optional
   * for the same two reasons `state` is: a serve too old to send it, and a
   * row that has no config at all. Absent rather than empty, because an
   * empty record would be a row claiming to have been configured as nothing.
   */
  config: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
  configurationValues: Schema.optionalKey(Schema.Array(PolicyValue)),
  configurationNode: Schema.optionalKey(Schema.Struct({ file: Schema.String, id: Schema.String })),
  desiredOn: Schema.optionalKey(Schema.Boolean),
  environment: Schema.optionalKey(Schema.Array(EnvironmentReading)),
  switchPersistence: Schema.optionalKey(Schema.Literals(["file", "session"])),
  /**
   * WHERE THIS ROW CAME FROM, when it came from the VAULT rather than the build
   * — the whole of what a dynamic plugin adds to this member.
   *
   * ABSENT on every compiled-in row, and its presence IS the distinction: a row
   * with a source is one somebody wrote into the directory this serve is about
   * — a FOLDER, `plugins/<word>/`, with a README for a person and one or two
   * halves for the machine — and everything that is true only of such a row
   * hangs off it.
   *
   * IT IS WHAT THE PLUGIN'S OWN PAGE IS DRAWN FROM, whole, which is why there
   * is so much of it. The page is reached by address, so it must be drawable
   * from the roster a tab already holds rather than from a second fetch per
   * plugin — and everything on it (the title, the sentence, the README, the
   * code, what it uses, which conversation is building it) is a fact about one
   * row that moves when that row moves.
   *
   * `server` and `browser` are the SOURCE ITSELF, and they travel because
   * approving a plugin is reading it. That is the one gesture in this product
   * where a person is deciding about code rather than about a setting, and a
   * panel that asked them to say yes to a content hash would be asking them to
   * approve something they cannot see. It is the one member on this spec whose
   * size is a person's own writing rather than a bound olai keeps — which is the
   * honest reading of the cost rule (`./host.ts`'s `hostFaces`) rather than an
   * exemption from it: what is on the wire is what somebody put in their vault
   * for the express purpose of being read here.
   *
   * `approved` is whether THIS VERSION is the one a person said yes to — the
   * derived answer, so a browser never re-implements what `always` means or how
   * a hash is compared.
   *
   * `chunk` is where the browser half is served from, and it is present only on
   * a row that is RUNNING with a face: it is the URL the tab loads instead of
   * the compiled-in chunk a built row has (`@olai/bundle`'s `rows.ts`). The
   * version is in the path, so a re-approved edit is a different URL and no
   * cache can hand back the code somebody approved before it.
   *
   * OPTIONAL, like every other addition to this row and for the reasons `state`
   * gives: a tab left open across a downgrade must not fail the roster's decode,
   * because every plugin's mount hangs off it.
   */
  source: Schema.optionalKey(Schema.Struct({
    /** The folder the plugin IS, with its trailing slash — `plugins/hex-swatch/`.
     *  What the page shows over the code and what the Commit panel's rows sit
     *  under. */
    folder: Schema.String,
    /** What a person calls it: the README's first heading, or the folder word
     *  where there is no README. Prose, renameable, never an identity — the
     *  word is `name`, one field up. */
    title: Schema.String,
    /** One sentence, from the README's first paragraph. Empty where the README
     *  has nothing under its heading, and the page says nothing rather than
     *  inventing a line. */
    description: Schema.String,
    /** The README verbatim, for the page's *What it does* — rendered as the
     *  markdown it is. Absent for a folder that has none. */
    readme: Schema.optionalKey(Schema.String),
    /** The content hash of every code file, by path — what an approval names. README edits
     *  do not move it, which is why a person can fix a typo in the prose
     *  without being asked about code again. */
    version: Schema.String,
    /** Whether {@link version} is the version a person approved. */
    approved: Schema.Boolean,
    /**
     * ...AND WHETHER THERE IS AN APPROVAL AT ALL, for some version — which is
     * the fact that tells *nobody has read this yet* from *you approved this
     * and then it changed*.
     *
     * The switch cannot tell them apart and used to be asked to: a folder
     * copied in with `on: yes` and no approval read as *paused · changed since
     * you turned it on*, and an approved plugin somebody then switched off and
     * edited read as *nobody has read it yet*. Both sentences were about a
     * different plugin than the one on screen.
     */
    decided: Schema.optionalKey(Schema.Boolean),
    /** ...and whether that approval is the STANDING one — `always`, every later
     *  version included. The menu that sets it draws the way back out of it in
     *  its place, so the page has to know which of the two it is looking at. */
    trusting: Schema.optionalKey(Schema.Boolean),
    /**
     * WHETHER AN AGENT IS STILL WRITING THIS FOLDER — the answer, not the
     * evidence.
     *
     * A ROSTER CANNOT SEE AN AGENT'S KEYSTROKES, and the files landing are not
     * a done signal: the guide has the builder write the README, then
     * `server.ts`, then `browser.tsx`, so a page that called a folder finished
     * when its server half landed rang *Ready for you* at a plugin whose face
     * was still being written — and a person who pressed **Turn on** was
     * paused by the very next write. What ends it is the agent saying so:
     * `vault-plugins_run` at the version on disk, answered with no fault,
     * which the authoring guide already requires as a build's last act. The
     * serve writes that version on the plugin's settings node, so a build that
     * finished before a reboot is still finished after one.
     *
     * ...AND IT IS THE SERVE'S SENTENCE, for `approved`'s reason three fields
     * up: this used to ride as the raw version the builder last ran, and every
     * reader of it compared two hashes for itself. The protocol it encodes —
     * which call means *done*, which file order a build follows, whether a
     * faulted run counts — is the AGENT CONTRACT's and revs with the guide and
     * the preamble, both of which the serve ships. A page is a bad place to
     * keep half of a contract it cannot read the other half of.
     *
     * Absent on a plugin nobody is building, which includes every plugin
     * somebody has already approved once: an agent editing a folder a person
     * said yes to is not a build in progress, it is a change to something
     * that was running.
     */
    building: Schema.optionalKey(Schema.Boolean),
    /** Whether the person's `on` switch is up, independent of whether this
     *  version is approved: a plugin can be on and PAUSED by an edit, which is
     *  two facts and not one. */
    on: Schema.Boolean,
    /** The two entries, verbatim. `browser` is absent for a plugin with no
     *  face. Kept beside {@link files} for a tab that reads only these two. */
    server: Schema.String,
    browser: Schema.optionalKey(Schema.String),
    /**
     * EVERY CODE FILE OF THE FOLDER, by path, in the order the page lists
     * them: the two entries, then the rest by path. This is the whole of what
     * the version is a hash of, and the page draws each one.
     *
     * `approved` is the text the APPROVED version had, present only where it
     * DIFFERS — which is exactly the paused row, and exactly where a diff is
     * drawn. It is `""` for a file added since, and `text` is absent for a file
     * removed since. Absent otherwise, rather than a copy: a row whose code
     * nobody has touched would carry its source twice, on every roster, for a
     * diff nothing draws.
     */
    code: Schema.optionalKey(Schema.Array(Schema.Struct({
      path: Schema.String,
      text: Schema.optionalKey(Schema.String),
      approved: Schema.optionalKey(Schema.String),
    }))),
    /**
     * WHAT THE CODE REACHES FOR, said in plain words with the technical name
     * beside it — read statically off each half's imports and its service and
     * slot literals (`olai-plugin-vault-plugins`' `uses.ts`).
     *
     * A SUMMARY OF THE IMPORTS and not a permission list, which is what the
     * page says beneath it: the code runs with this server's authority and this
     * is a reading of what it was written to use, not a fence around what it
     * can.
     */
    uses: Schema.optionalKey(Schema.Array(Schema.Struct({
      /** The plain sentence — "Adds a property kind to this vault: hex". */
      said: Schema.String,
      /** ...and the technical name beside it — `Kinds`, `outline.row.chip`. */
      named: Schema.String,
    }))),
    /**
     * WHETHER A CHAT IS AT THIS PLUGIN'S PAGE — the conversation building it,
     * which is the chat about the address `/plugins/<word>` and nothing
     * written on the plugin's own node.
     *
     * A BOOLEAN AND NOT THE CHAT'S NODE, because no reader of this ever
     * wanted the node: the page docks the chat by ADDRESS (chat's own
     * `DockDoor.open`), the serve speaks into it by address, and what each
     * face actually asks is *is there one*. Carrying the id made the roster a
     * second place the binding was recorded, and the two could disagree the
     * moment somebody retitled the chat.
     *
     * Absent where there is none, which is a plugin nobody asked an agent
     * for — or one whose chat has been retitled or trashed since.
     */
    chat: Schema.optionalKey(Schema.Boolean),
    /**
     * ...AND WHETHER THERE IS ANYBODY BEHIND IT RIGHT NOW — the serve holding a
     * conversations door, which is chat being up on THIS serve.
     *
     * A bound conversation is a fact about the vault and survives chat being
     * switched off; being able to speak into it is a fact about the serve and
     * does not. A page that read only the first offered *Ask the agent to fix
     * it*, sent the words into a door that was not there, and said nothing —
     * which is the shape of every button that lies.
     */
    asking: Schema.optionalKey(Schema.Boolean),
    /** Where the built browser half is served — only while it is running. */
    chunk: Schema.optionalKey(Schema.String),
  })),
})
export type BuiltPlugin = typeof BuiltPlugin.Type

/**
 * WHERE A DYNAMIC PLUGIN'S BROWSER HALF IS SERVED FROM — the prefix both ends
 * spell, and neither invents.
 *
 * The same arrangement `ASSET_PREFIX` has one member over: the server answers
 * under it and the tab imports from it, so a rename is one constant rather than
 * two strings that agree until they do not. Under `/_olai/` with the hashed
 * assets, because it is the same kind of thing — code this server built, named
 * by its content, and immutable at the name it is served under.
 */
export const PLUGIN_CHUNK_PREFIX = "/_olai/plugins/"

/**
 * A PLUGIN THE VAULT DEFINES IS A FOLDER, and these are the names in it that
 * mean something.
 *
 * Here for `PLUGIN_CHUNK_PREFIX`'s reason exactly: several ends spell them and
 * none may invent one. The SERVE reads the folder (`olai-plugin-vault-plugins`'
 * `source.ts`), the PAGE draws the file names over the code it shows, the
 * agent's `vault-plugins_write` takes a path in the folder as its argument,
 * and the file claim that puts `.ts` in the set at all is scoped to
 * {@link PLUGIN_FOLDER}.
 *
 * `README.md` is MARKDOWN'S file, not this row's: it is a document a person
 * reads, it is claimed by the markdown row like any other, and the only thing
 * this package says about it is where it sits. The code files are this row's,
 * because nothing else in a vault would want `.ts` in its revision.
 * `server.ts` and `browser.tsx` are the two ENTRIES: what the serve starts and
 * what the tab loads, each with whatever other code file of the folder it
 * imports.
 */
export const PLUGIN_FOLDER = "plugins/"
export const PLUGIN_README_FILE = "README.md"
export const PLUGIN_SERVER_FILE = "server.ts"
export const PLUGIN_BROWSER_FILE = "browser.tsx"

/**
 * WHETHER `path`, written relative to a plugin's folder, is one of its CODE
 * files — a `.ts` or `.tsx` file at any depth, named by plain segments.
 *
 * One rule, because four ends ask it: the serve's reading deciding which files
 * are the plugin's code, the agent's write door checking its argument, the
 * page's address deciding which file a path may open at, and **Delete…**
 * naming what to remove.
 *
 * NO LINE BREAK AND NO CONTROL CHARACTER in a name: a file's name is shown to
 * a person as a tab's label, and a name that could end a line has no place
 * near text that is evaluated. Such a file is not the plugin's code, so it is
 * never built; an import of it is refused as a file the folder does not hold,
 * and the write door refuses to write one.
 */
export const isPluginCode = (path: string): boolean =>
  /\.tsx?$/.test(path)
  && !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(path)
  && path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..")

/**
 * ...AND A FOLDER'S FILES IN THE ORDER IT IS READ IN: prose, the server entry,
 * the browser entry, then every other code file by path.
 *
 * The order is the page's and the delete's, which are the two readers with an
 * opinion about it: a ledger should read the way the page lists the files.
 */
export const pluginFileOrder = (paths: Iterable<string>): ReadonlyArray<string> => {
  const first = [PLUGIN_README_FILE, PLUGIN_SERVER_FILE, PLUGIN_BROWSER_FILE]
  const held = new Set(paths)
  return [
    ...first.filter((one) => held.has(one)),
    ...[...held].filter((one) => !first.includes(one)).sort(),
  ]
}

/** One code file as a row carries it — `BuiltPlugin.source.code`'s element. */
export interface PluginCodeFile {
  readonly path: string
  readonly text?: string
  readonly approved?: string
}

/**
 * ...AND EVERY CODE FILE A ROW CARRIES, in the page's order — or, from a serve
 * that sends only the two entries, those two. Beside the schema because both
 * pages that print a plugin's code read it, and the fallback is a fact about
 * this wire's two shapes rather than about either page.
 */
export const codeFilesOf = (source: {
  readonly code?: ReadonlyArray<PluginCodeFile>
  readonly server: string
  readonly browser?: string
}): ReadonlyArray<PluginCodeFile> =>
  source.code ?? [
    { path: PLUGIN_SERVER_FILE, text: source.server },
    ...(source.browser === undefined ? [] : [{ path: PLUGIN_BROWSER_FILE, text: source.browser }]),
  ]

/**
 * THE WORD — a plugin's folder name, and the same shape a bundle row's `id`
 * has.
 *
 * Beside the layout above rather than in the serve's folder reader, for the
 * reason the palette's `slugOf` is in this package's door: BOTH ENDS SPELL IT.
 * The serve refuses a folder that is not a word; the palette refuses the name
 * as it is typed, the page's address refuses a word it will not route, and the
 * sidebar refuses to link a row it cannot address. Three browser modules were
 * reaching into a module that reads a `Reading` and hashes with Bun for one
 * regex — a grammar that revs with the settings-file layout, borrowed across a
 * boundary that revs with a vault revision.
 */
export const WORD = /^[a-z][a-z0-9-]*$/

/**
 * THE WORDS A ROW CAN BE IN, and each is a different morning.
 *
 *   - `running`  composed: members on the wire, faces drawn, probe run, kinds
 *                held. The ordinary state and the only one that is good news.
 *   - `off`      the vault policy leaves it off. Total absence, asked for.
 *   - `optIn`    this BUILD leaves it off until somebody asks — the row's own
 *                `disabled`, which is the built-in default living in the file
 *                the loader reads. Also total absence, and NOBODY ASKED, which
 *                is why it is not the same word as `off`: a row nobody chose is
 *                not a row somebody turned off, and only one of the two is
 *                worth a person's attention when they went looking for a chip.
 *   - `switched` a person stopped a row through its session-only switch.
 *                Reader infrastructure and dynamic definitions retain this
 *                process-local state; ordinary built rows persist `on` in the
 *                policy file and report `off` after the write settles.
 *   - `failed`   its `apply` DIED, which the registry records as a throw out of
 *                the mount. The one word that is a FAULT: it was asked
 *                for, it is absent, and nothing else on screen says so.
 *   - `pending`  A PERSON HAS NOT DECIDED. Only ever a row the VAULT defines
 *                ({@link BuiltPlugin.source}): the source is written, this
 *                version is not the one anybody approved, and nothing of it has
 *                been imported, compiled or run. The panel shows its source
 *                and approval action, which authorizes code rather than
 *                changing a behaviour setting.
 *   - `waiting` a required service is absent. The row activates when its
 *                provider arrives and returns here when that provider leaves.
 *
 * ## The LIST is the declaration, and the type is derived from it
 *
 * It was the other way round: a union, and a `Set` built from it. Those are two
 * spellings of one vocabulary, and only one of them was checked — `new
 * Set<PluginState>([…])` does not demand exhaustiveness, so a sixth word added
 * to the union and to the composition root would compile clean while the set
 * still held five, and the new word would fall silently through
 * {@link pluginState}'s narrowing to `running`/`off`.
 *
 * That is the exact failure the narrowing exists to prevent, arriving through
 * the narrowing's own vocabulary. One `as const` array, the type read off it,
 * and a seventh word is one edit that cannot be half-made.
 */
const STATES = ["running", "off", "optIn", "failed", "waiting", "switched", "pending"] as const

export type PluginState = (typeof STATES)[number]

/** The seven, as a set — what {@link pluginState} asks. */
const KNOWN: ReadonlySet<string> = new Set<string>(STATES)

/**
 * WHAT WORD A ROW IS IN — the one reading of {@link BuiltPlugin.state}, and the
 * one place an absent or unknown word is answered.
 *
 * ## Why it narrows rather than decodes
 *
 * The field is a plain optional string precisely so that neither an older serve
 * (which declares none) nor a newer one (which may name a sixth) can fail the
 * roster's decode — and a roster that fails to decode takes EVERY plugin's
 * mount down, not this row's. That decision is only worth making if somebody
 * then narrows, which is here: a word this build does not know falls back to
 * what `running` already said, so the worst a strange serve can do is draw the
 * row the way this app drew every row before the field existed.
 *
 * ## And why the fallback is `running`, not `off`
 *
 * `running` is the field the two ends have always agreed on and the one the
 * mount licences are read from. A narrowing that answered `off` for a row whose
 * `running` is `true` would put the panel and the page into two different
 * stories about the same plugin — a chip in the bar, and a row saying it is not
 * there. So this refines `running` and can never contradict it.
 */
export const pluginState = (plugin: BuiltPlugin): PluginState => {
  const word = plugin.state
  if (word !== undefined && KNOWN.has(word)) {
    // ...and a serve that says `running` while `running` is false, or the other
    // way round, is not a state this can carry either: the boolean wins, for
    // the reason above. Only the ABSENT words are refinements of `false`.
    const claimed = word as PluginState
    if ((claimed === "running") === plugin.running) return claimed
  }
  return plugin.running ? "running" : "off"
}

/**
 * THE ROSTER: every plugin compiled in, in registry order, and what the
 * operator said.
 *
 * Registry order rather than sorted, because the registry is a FILE
 * (`@olai/bundle`'s `olai.yml`) and the order a build lists its plugins in is
 * the order `--help` names them in — a panel that re-sorted would put the rows
 * in an order nothing else in the product uses.
 */
export const PluginRoster = Schema.Struct({
  configurationFile: Schema.optionalKey(Schema.String),
  configurationError: Schema.optionalKey(Schema.String),
  configurationAvailable: Schema.optionalKey(Schema.Boolean),

  instance: Schema.optionalKey(Schema.Struct({
    hostname: Schema.String,
    // Older serves sent the name without provenance. They remain decodable.
    hostnameAuthor: Schema.optionalKey(Schema.Literals(["env", "process"])),
    host: Schema.String, port: Schema.Number,
    hostAuthor: Schema.Literals(["flag", "default", "process"]), portAuthor: Schema.Literals(["flag", "default", "process"]),
    policy: Schema.Array(PolicyValue),
    configurationNode: Schema.optionalKey(Schema.Struct({ file: Schema.String, id: Schema.String })),
    origins: Schema.Array(Schema.String),
    bearer: Schema.Struct({ set: Schema.Boolean }),
  })),
  /** Every plugin THIS RUNTIME COMPOSES OVER. Empty for a runtime handed no
   *  plugins at all — `olai surface`, the headless faces, every server test —
   *  which composes no sibling surface and so has no roster to be about. */
  built: Schema.Array(BuiltPlugin),
  /** HOW MANY TIMES THE SIGN-IN PROVIDER HAS BEEN OFFERED — the providing
   *  row offers it again when switched on or restarted by a settings edit —
   *  or absent while no row provides it. A socket keeps what its upgrade
   *  resolved (the headers and the person made of them), so a tab replaces
   *  its open socket when this number moves. (It does the same when a row
   *  serving a surface is mounted again, which `built`'s generations say.) */
  upgrade: Schema.optionalKey(Schema.Number),

})
export type PluginRoster = typeof PluginRoster.Type

/** Both ends judge the declaration against the claims carried by their reading. */
export const watchable = (
  claims: Claims,
  wake: { readonly walks?: string | undefined },
  file: string,
): boolean => {
  const kind = fileKind(claims, file)
  return kind !== null && claims.byKind.get(kind)?.holds === wake.walks
}

/**
 * NO ROSTER: no plugin to say anything about, and nobody having said anything.
 *
 * Two states in one value, deliberately, because they draw the same nothing:
 * a page that has not heard from the server yet, and a runtime that composes no
 * plugins at all. Neither has a row, and a panel drawing rows off `built` is
 * empty for both without asking which it is — where a seed that listed the
 * build's plugins as `running: false` would flash "kolu is off" at a serve
 * running kolu on its way to the truth. That is the same argument `GIT_OFF`
 * makes for seeding the git cell with the setting face rather than the fault.
 */
export const NO_ROSTER: PluginRoster = { built: [] }

/**
 * TWO ROSTERS THAT SAY THE SAME THING ARE ONE — and this cell needs an `equals`
 * now, where for its whole life it did not.
 *
 * A roster seeded only at boot needed no equality check. Runtime lifecycle
 * changes and file policy now republish it throughout the serve.
 *
 * That stopped being true in two steps. A plugin is a FIBER, so the roster is
 * republished from the re-compose — every register and every dispose — and the
 * word on a row is read live. And the TAB now MOVES on it: a roster change is a
 * `redial`, which builds a new wire, tears down every standing subscription on
 * the old one and rebuilds the page's whole tree. A republish that carries the
 * identical value would do all of that for nothing, and it is not a rare case:
 * a reconnect republishes, and so does any re-compose that ended where it
 * started.
 *
 * `Schema.toEquivalence` rather than a hand-written walk, for the reason every
 * other `equals` on this spec takes it: the shape is the schema's, so a
 * comparison written out here would be a second reading of it, free to miss the
 * field somebody adds. The optional keys are part of that — a row whose `state`
 * moved from `waiting` to `running` is a different roster, and a hand-rolled
 * comparison of `name` and `running` would have called it the same one.
 */
export const sameRoster: (a: PluginRoster, b: PluginRoster) => boolean = Schema
  .toEquivalence(PluginRoster)

/** Pure readings of the roster, independent of this tab's mounted controls.
 * The panel walks the build: no plugin names or configuration keys belong here.
 * Enablement is visible in the switch. Only failures and waits add a reason,
 * a few words at rest and the full sentence in the row's detail; repeating a
 * shared explanation beneath each row hides the rows needing help.
 * Drafts and pending requests belong to the mounted controls, while section
 * state belongs to the inspector activation. Neither is another policy store.
 */
import { type EnvironmentReading, CONFIGURATION_FILE, configurationBroken, configurationUnavailable } from "@olai/plugin-api/configuration"
import type { RowReport } from "@olai/plugin-api"
import type { BuiltPlugin, PluginRoster } from "@olai/surface"
import { pluginState } from "@olai/surface"
import type { PluginLook } from "@olai/surface/management"
import type { PreferencesPanel } from "olai-plugin-preferences/contract"
import { rowValues, type PolicyReading } from "./contracts/knobs.ts"
import { sameList } from "@olai/web/client/same.ts"

/** The rows to draw, in the order the build lists its plugins. A build with no
 *  plugins, and a page that has not heard from the server yet, both draw none —
 *  see `@olai/surface`'s `NO_ROSTER` for why those two are one value. */
export const pluginRows = (roster: PluginRoster): ReadonlyArray<BuiltPlugin> => roster.built

/** The two words a plugin's strip can read, and what each of them asks for. */
export type PluginPick = "on" | "off"

/**
 * WHAT THE STRIP SHOWS AND WHETHER IT MAY BE PRESSED — the whole of the switch's
 * state, as a function of the row and one fact this tab owns.
 *
 * ## The value is the BOOLEAN, independently of the detailed state
 *
 * `running` is the field the two ends have always agreed on and the one every
 * mount licence is read from (`@olai/surface`'s `pluginState` argues it from
 * the other side). A strip that showed On for `waiting` — a plugin that was
 * asked for and has not arrived — would be a control claiming a fact the rest
 * of the page is drawn from the negation of. The WHY of an absence is the
 * hint's job; the switch has two words, and it answers
 * the question the switch is asking.
 *
 * ## A FAILED ROW STILL DRAWS ONE, which is a ruling rather than a leftover
 *
 * A plugin whose `apply` died is off, and pressing On is exactly the gesture a
 * person has for *try that again* — the second half of it is the loader
 * re-importing the module and re-running the apply, which is the only retry
 * this product has. Hiding the switch there would leave the one row on the
 * panel that is a FAULT as the one row with nothing to do about it.
 *
 * ## FROZEN IS THIS TAB'S OWN REQUEST, and nothing else
 *
 * `flipping` is true between the press and the server's answer. It is not a
 * fact about the serve — it is about the button under this reader's finger,
 * which must not be pressed twice — and it is a signal in `./Panel.tsx` for
 * that reason.
 *
 * **The roster's own republish cannot stand in for it.** The serve does not
 * move the roster until the bundle has SETTLED — a flip disposes a row, and
 * every row that named one of its doors unloads with it — so between the press
 * and the settle the cell still carries the value the strip already shows.
 * Without this the strip would sit there reading On, live, inviting the second
 * press that starts a second flip across the first one.
 *
 * The value STAYS PUT while frozen rather than jumping to what was pressed: an
 * optimistic strip is this tab asserting a fact it has not been told, on the one
 * panel whose entire job is to say what is actually running.
 */
export const pluginSwitch = (
  plugin: BuiltPlugin,
  flipping: boolean,
): { readonly value: PluginPick; readonly frozen: boolean } => ({
  value: plugin.running ? "on" : "off",
  frozen: flipping,
})

/** One component of a running row that is stuck in this tab — `component` is
 *  the part after the row's name (`shell/palette` → `palette`), or `undefined`
 *  for the row's own browser half. */
export type TabPart = { readonly component: string | undefined; readonly report: RowReport }

/**
 * WHAT IS WRONG WITH A ROW, as one tagged reading — or `null`, the ordinary
 * answer: a row that is on and fine, or off because somebody left it off, is
 * said by its switch. The few words at rest ({@link CONDITION_WORDS}), the full
 * sentence in the detail ({@link conditionSaid}) and the tone
 * ({@link CONDITION_TONE}) are tables over this tag, so no reader classifies a
 * row by its words.
 *
 * `blocked` names the doors a waiting row is short of, because "something it
 * needs" is the sentence that sends a person to the source: a service with
 * nobody behind it is another ROW's to offer. A running row can still be stuck
 * in this tab (`tabFailed`, `tabStarting`); a browser-only row that has not
 * reported once the tab has heard from others is `tabStarting` with no parts.
 * `setup` is the one arm only the row's own plugin can answer (`needs`).
 */
export type RowCondition =
  | { readonly kind: "failed"; readonly fault: string | undefined }
  | { readonly kind: "pending" }
  | { readonly kind: "starting" }
  | { readonly kind: "blocked"; readonly missing: ReadonlyArray<string> }
  | { readonly kind: "tabFailed"; readonly parts: ReadonlyArray<TabPart> }
  | { readonly kind: "tabStarting"; readonly parts: ReadonlyArray<TabPart> }
  /** The row's own plugin answered with words for what it needs; `said` is
   *  those words verbatim, and they are what the panel draws beside the name
   *  (`./slots.ts`'s `PluginsRowFace.needs`). */
  | { readonly kind: "setup"; readonly said: string }

export const rowCondition = (
  plugin: BuiltPlugin,
  reports: ReadonlyMap<string, RowReport> = new Map(),
  needs: string | null = null,
): RowCondition | null => {
  switch (pluginState(plugin)) {
    case "failed":
      return { kind: "failed", fault: plugin.fault }
    case "pending":
      return { kind: "pending" }
    case "waiting":
      return plugin.missing === undefined || plugin.missing.length === 0
        ? { kind: "starting" }
        : { kind: "blocked", missing: plugin.missing }
    case "running": {
      const parts: TabPart[] = []
      for (const [name, report] of reports) {
        if (name !== plugin.name && !name.startsWith(plugin.name + "/")) continue
        if (report.state === "waiting" || report.state === "failed")
          parts.push({ component: name === plugin.name ? undefined : name.slice(plugin.name.length + 1), report })
      }
      if (parts.some(({ report }) => report.state === "failed")) return { kind: "tabFailed", parts }
      if (parts.length > 0 || (plugin.browserOnly && reports.size > 0 && reports.get(plugin.name)?.state !== "running"))
        return { kind: "tabStarting", parts }
      return needs === null ? null : { kind: "setup", said: needs }
    }
    default:
      return null
  }
}

/** Whether two readings say the same thing about a row. {@link rowCondition}
 *  mints a fresh little object on every run, so a reader holding one still
 *  needs to be told when the WORDS have not moved. */
export const sameCondition = (a: RowCondition | null, b: RowCondition | null): boolean => {
  if (a === null || b === null) return a === b
  if (a.kind !== b.kind) return false
  if (a.kind === "failed") return a.fault === (b as typeof a).fault
  if (a.kind === "blocked") return sameList(a.missing, (b as typeof a).missing)
  if (a.kind === "tabFailed" || a.kind === "tabStarting") {
    const other = (b as typeof a).parts
    return a.parts.length === other.length
      && a.parts.every((part, at) => part.component === other[at]!.component && part.report === other[at]!.report)
  }
  if (a.kind === "setup") return a.said === (b as typeof a).said
  return true
}

type ConditionKind = RowCondition["kind"]

/** THE ROW'S STATE IN A FEW WORDS, beside its name at rest — every kind the
 *  ROSTER can read. A `setup` row is not here: its words are its own plugin's
 *  (`./slots.ts`'s `PluginsRowFace.needs`), carried on the condition itself,
 *  which is what {@link conditionWords} reads. */
export const CONDITION_WORDS: { readonly [K in Exclude<ConditionKind, "setup">]: string } = {
  failed: "Failed",
  pending: "Needs approval",
  starting: "Starting…",
  blocked: "Can't start",
  tabFailed: "Failed in this tab",
  tabStarting: "Starting in this tab",
}

/** The few words the panel draws beside a row's name, from either source. */
export const conditionWords = (condition: RowCondition): string =>
  condition.kind === "setup" ? condition.said : CONDITION_WORDS[condition.kind]

/** How the words are coloured: a fault is an alarm, a wait is in progress. */
export const CONDITION_TONE: { readonly [K in ConditionKind]: "alarm" | "doing" | undefined } = {
  failed: "alarm",
  pending: undefined,
  starting: "doing",
  blocked: "doing",
  tabFailed: "alarm",
  tabStarting: "doing",
  setup: undefined,
}

/** THE PLUGIN'S OWN SENTENCE, verbatim — or the honest nothing. */
const said = (fault: string | undefined): string =>
  fault === undefined ? `It gave no message.` : `It said: “${fault}”.`

/** What each stuck part of this tab says, in the order the tab reported them. */
const inTab = (parts: ReadonlyArray<TabPart>): string =>
  parts.map(({ component, report }) => {
    const label = component === undefined ? "In this tab" : `In this tab (${component})`
    return report.state === "failed"
      ? `${label}: failed to start. ${report.fault ?? "It gave no message."}`
      : `${label}: still starting${report.state === "waiting" && report.missing?.length ? ` (needs ${report.missing.join(", ")})` : ""}.`
  }).join(" ") || "Not started in this tab yet."

/** THE FULL SENTENCE in the row's detail. Approval and setup say nothing
 *  here: the definition's own block and the plugin's own face are what to do. */
const CONDITION_SAID: { readonly [K in ConditionKind]: (condition: Extract<RowCondition, { kind: K }>) => string | null } = {
  failed: ({ fault }) => `Failed to start. ${said(fault)} Switch it off and on to try again.`,
  pending: () => null,
  starting: () => `Starting…`,
  blocked: ({ missing }) => `Can't start: another plugin it needs isn't running (${missing.join(", ")}).`,
  tabFailed: ({ parts }) => inTab(parts),
  tabStarting: ({ parts }) => inTab(parts),
  setup: () => null,
}

export const conditionSaid = (condition: RowCondition): string | null =>
  (CONDITION_SAID[condition.kind] as (condition: RowCondition) => string | null)(condition)

/**
 * THE ROWS THAT STOP WITH THIS ONE, as one phrase — or nothing at all.
 *
 * ABSENT AND EMPTY ARE ONE ANSWER HERE, which is the opposite of the rule
 * `waiting`'s list keeps one arm up, and the difference is what each absence
 * MEANS. A `waiting` row with no `missing` is a settle still in flight — it IS
 * waiting on something and cannot yet say what — so the sentence has to survive
 * having no names. A `running` row with no `carrying` is a row nothing depends
 * on, which is a whole answer and the ordinary one: most rows carry nobody, and
 * the switch needs no dependency confirmation.
 *
 * A serve too old to send the field at all lands on the same arm, and correctly:
 * it is telling this tab nothing about what depends on what, and a panel that
 * invented a warning out of that silence would be worse than one that kept
 * quiet.
 */
const carries = (plugin: BuiltPlugin, named: (name: string) => string): string | undefined =>
  plugin.carrying === undefined || plugin.carrying.length === 0
    ? undefined
    : plugin.carrying.map(named).join(", ")

/**
 * WHAT PRESSING OFF WILL COST — carrying, or the row's own switchHint.
 *
 * On the running row this used to be a caption. It is a confirm now: the
 * ordinary On says nothing, and the sentence appears when the switch is about
 * to move. {@link rowCondition} is `null` for the same rows.
 */
export const pluginConfirm = (
  plugin: BuiltPlugin,
  look: (name: string) => PluginLook = () => ({}),
  /** Where a carried row is found, so it is named as its own row is. */
  roster: PluginRoster = { built: [] },
): string | null => {
  const carry = carries(plugin, (name) => displayName(roster.built.find((one) => one.name === name) ?? { name, running: false }, look(name)))
  if (carry !== undefined) return `Turning it off also stops ${carry}.`
  return look(plugin.name).switchHint ?? null
}

/**
 * A plugin the VAULT defines — presence of {@link BuiltPlugin.source} is the
 * whole distinction. Not a YAML section: these rows are not in `olai.yml`, and
 * a section spelled here would be the inspector naming a plugin's origin in
 * the one file that must not.
 */
export const THIS_VAULT = "Your plugins"

export const NEEDS_YOU = "Needs attention"

/** THE NAME A PERSON READS — the build's own label for the row (`olai.yml`'s
 *  `label`), or the plugin's name where the build gives none, which is every
 *  vault-defined row. The name itself stays the settings namespace and is
 *  shown in the row's detail. */
export const displayName = (plugin: BuiltPlugin, look: PluginLook = {}): string =>
  plugin.source === undefined ? look.label ?? plugin.name : plugin.name

/**
 * WHERE A PLUGIN THE VAULT DEFINES LIVES, as the two things a row can say about
 * it: the folder it IS, and the address of the page that draws that folder.
 *
 * ## The address is DERIVED from the folder, because they are the same place
 *
 * `plugins/hex-swatch/` and `/plugins/hex-swatch` are one fact spelled for two
 * audiences — a path somebody can open in their editor, and an address this app
 * can route. Spelling the second one independently here would be this package
 * holding a copy of another row's route grammar, and a copy that agreed with it
 * right up until the day somebody moved the page: the panel would go on drawing
 * a link to an address nothing claims, which is a dead link no type can catch.
 * So the folder the ROSTER carries is the single input, and the only thing this
 * function adds is the leading slash a route needs and the trailing one a path
 * has (`@olai/surface`'s `BuiltPlugin.source.folder`, whose own note says the
 * slash is part of it).
 *
 * ## It answers `undefined` for a built row, and that is the whole guard
 *
 * A row compiled into this build has no folder and no page — there is nothing
 * to draw and no address to invent — so the reading that decides whether to
 * draw the link is the same one that produces it. A panel that asked "is this a
 * vault plugin?" in one place and built the href in another would be two
 * answers to one question, and the second one would be reachable with no
 * source.
 */
export const pluginPage = (plugin: BuiltPlugin): string | undefined =>
  plugin.source === undefined ? undefined : `/${plugin.source.folder.replace(/\/+$/, "")}`

/** THE FOLDER, as a person reads it — the roster's own spelling, trailing slash
 *  and all, because what this says is *there is a directory here* and a path
 *  without one reads like a file. */
export const pluginFolder = (plugin: BuiltPlugin): string | undefined => plugin.source?.folder

/** The sentence over the link to a plugin's page. It names the PAGE rather than
 *  the plugin, because the plugin's own name is already the row this link sits
 *  in, and a link that repeated it would say the word twice to a reader hearing
 *  the row read out. */
export const pluginPageLabel = "Open its page"

export type PluginGroup = {
  readonly label: string
  readonly needs: boolean
  readonly collapsed: boolean
  readonly rows: ReadonlyArray<BuiltPlugin>
}

/**
 * WHERE ONE ROW GOES, as four readings and the row itself.
 *
 * The walk below is a function of these and of nothing else, which is what
 * lets the panel ask them ONE ROW AT A TIME: a memo per row, so the panel's
 * grouping follows forty-odd small answers rather than subscribing itself to
 * every field of every plugin on the serve ({@link groupPlaces},
 * `./Panel.tsx`). A row whose state moves wakes its own reading and the walk;
 * the other rows' readings are not re-asked.
 */
export interface RowPlace {
  readonly plugin: BuiltPlugin
  readonly name: string
  /** Filed under *Needs attention*, which is a group of its own and open. */
  readonly needs: boolean
  /** …or the heading it sits under otherwise. */
  readonly section: string
  /** The app's own machinery: its group sorts after the rest. */
  readonly quiet: boolean
  /** Off by the BUILD's own default — a maintained test fixture nobody asked
   *  for. A group whose every row is one is not listed at all; it reappears
   *  the moment one of its rows is switched on (a test serve selecting it),
   *  so nothing a scenario turns on is hidden from it. */
  readonly unasked: boolean
}

/** Whether two places put their row in the same place. The row itself is
 *  compared by identity: the roster keeps a record's identity across the
 *  frames that did not move it. */
export const samePlace = (a: RowPlace, b: RowPlace): boolean =>
  a.plugin === b.plugin && a.name === b.name && a.needs === b.needs
  && a.section === b.section && a.quiet === b.quiet && a.unasked === b.unasked

/**
 * DOES THIS ROW STOP WITHOUT A PERSON?
 *
 * Three arms the ROSTER answers — a serve that failed, is still settling, or
 * cannot start for want of a door nobody offers — and the browser's own reports
 * beside them (the serve can be perfectly healthy while the half that draws in
 * this tab failed or waits).
 *
 * ...and ONE ARM ONLY THE ROW'S OWN PLUGIN CAN ANSWER, which is why this takes
 * a reader rather than reading a table: some plugins are running, faultless and
 * still of no use until somebody does something only that plugin knows about —
 * a mail row with no account connected is the case the slot was minted for. The
 * reader is a PARAMETER and never a module variable, so this file stays a
 * function of what the panel handed it, and a caller with no faces at all (a
 * test, a tab that hung none) asks nothing.
 */
const needsYou = (
  plugin: BuiltPlugin,
  reports: ReadonlyMap<string, RowReport>,
  needs: (plugin: string) => string | null,
): boolean => {
  if (needs(plugin.name) !== null) return true
  const state = pluginState(plugin)
  if (state === "failed" || state === "pending" || state === "waiting") return true
  for (const [name, report] of reports) {
    if (name !== plugin.name && !name.startsWith(plugin.name + "/")) continue
    if (report.state === "waiting" || report.state === "failed") return true
  }
  return false
}

const sectionOf = (plugin: BuiltPlugin, look: PluginLook): string =>
  plugin.source !== undefined ? THIS_VAULT : look.section ?? plugin.name

/** WHERE THIS ROW GOES — the four readings {@link groupPlaces} walks, asked of
 *  one row. The panel asks it per row and under a memo of its own; the whole
 *  roster at once is {@link pluginGroups}. */
export const rowPlace = (
  plugin: BuiltPlugin,
  look: (name: string) => PluginLook,
  reports: ReadonlyMap<string, RowReport> = new Map(),
  needs: (plugin: string) => string | null = () => null,
): RowPlace => {
  const seen = look(plugin.name)
  return {
    plugin,
    name: plugin.name,
    // ONE READING, so each row is asked once whether it needs a person. Two
    // filters asking the same question took two answers from `needs`, which is
    // LIVE state the row's own plugin holds
    // (`olai-plugin-plugin-inspector`'s `plugins.row`): a face that answered
    // differently between the passes would put its row in both groups, or in
    // neither.
    needs: needsYou(plugin, reports, needs),
    section: sectionOf(plugin, seen),
    quiet: seen.quiet === true,
    unasked: seen.optIn === true && plugin.running !== true,
  }
}

/**
 * THE PANEL'S WALK, grouped.
 *
 * Needs-you first (failed, pending, waiting, a browser that failed or waits, or
 * a row whose own plugin says it needs a person — {@link needsYou}). Then YAML
 * sections in roster order. Vault-defined rows that are not in Needs you sit in
 * {@link THIS_VAULT}, after the built-in catalogue, because that is where they
 * arrive on the cell.
 *
 * A group of only `optIn` rows none of which is running is hidden — fixtures
 * nobody asked for. Every ordinary group starts collapsed, and a group of only
 * quiet rows sorts after the others.
 *
 * It is a function of the PLACES and of nothing else — no roster, no look, no
 * face — which is the whole of why the panel can keep one small reading per
 * row rather than one enormous one for the walk ({@link RowPlace}).
 */
export const groupPlaces = (places: ReadonlyArray<RowPlace>): ReadonlyArray<PluginGroup> => {
  const attention: BuiltPlugin[] = []
  const rest: RowPlace[] = []
  for (const place of places) {
    if (place.needs) attention.push(place.plugin)
    else rest.push(place)
  }
  const groups: PluginGroup[] = []
  if (attention.length > 0) {
    groups.push({ label: NEEDS_YOU, needs: true, collapsed: false, rows: attention })
  }
  const order: string[] = []
  const buckets = new Map<string, RowPlace[]>()
  for (const place of rest) {
    const bucket = buckets.get(place.section)
    if (bucket === undefined) {
      order.push(place.section)
      buckets.set(place.section, [place])
    } else {
      bucket.push(place)
    }
  }
  // Every ordinary group starts shut: at rest the panel is its headings and
  // their counts, and the rows are a press away. Quiet groups — the app's own
  // machinery — sort after the ones a person is likelier to look for.
  const loud: PluginGroup[] = []
  const quietGroups: PluginGroup[] = []
  for (const label of order) {
    const members = buckets.get(label)!
    if (members.every((one) => one.unasked)) continue
    const quiet = members.every((one) => one.quiet)
    ;(quiet ? quietGroups : loud).push({ label, needs: false, collapsed: true, rows: members.map((one) => one.plugin) })
  }
  return [...groups, ...loud, ...quietGroups]
}

/** …and the same walk over a whole roster, for a caller with no reason to
 *  split it (this file's own tests, and anything drawing a roster it was
 *  handed rather than one it follows). */
export const pluginGroups = (
  roster: PluginRoster,
  look: (name: string) => PluginLook,
  reports: ReadonlyMap<string, RowReport> = new Map(),
  needs: (plugin: string) => string | null = () => null,
): ReadonlyArray<PluginGroup> =>
  groupPlaces(pluginRows(roster).map((plugin) => rowPlace(plugin, look, reports, needs)))

export const groupCount = (rows: ReadonlyArray<BuiltPlugin>): string => {
  const on = rows.filter((plugin) => plugin.running).length
  const off = rows.length - on
  if (off === 0) return `${on} on`
  if (on === 0) return `${off} off`
  return `${on} on · ${off} off`
}

/** Build defaults are not machine inputs a person can change here. */
export const environmentVisible = (one: EnvironmentReading): boolean =>
  one.kind !== "resource" || one.source !== "wrapper"

/** THE KNOB READINGS, defined one directory over and re-exported here.
 *
 *  They were defined in this file, and the panel's own files still import them
 *  from it. What moved is where they are DEFINED, not where they are read:
 *  another package draws a knob now, and a door onto this file would be a door
 *  onto the panel's whole walk (`./contracts/control.ts`). */
export {
  configurationAuthored,
  controlOf,
  knobAuthored,
  knobLabel,
  knobUnit,
  knobWidth,
  labelOf,
  pluginConfig,
  rowValues,
  type PolicyReading,
} from "./contracts/knobs.ts"
export const enableLabel = (name: string): string => `Enable ${name}`

export const configurationLinkLabel = `Open in ${CONFIGURATION_FILE.split("/").pop()}`
/** ONE LINK REPLACES A PROMOTED LEAF'S CONTROL, where the panel that drew it
 *  is up. The words say where the setting went, not what the control does. */
export const promotedLinkLabel = "Set in Preferences"

/** An environment reading's own description as a label: its first letter
 *  raised, nothing else touched. */
export const sentenceOf = (said: string): string => said.charAt(0).toUpperCase() + said.slice(1)
/** What an environment reading holds, in words — a secret says only whether
 *  it is there. */
export const environmentValue = (one: EnvironmentReading): string =>
  one.kind === "secret" ? (one.set ? "set" : "unset") : (one.value ?? "unset")


/** WHAT THIS ROW PROMOTED — the leaves its declaration marked as preferences
 *  (`@olai/plugin-api/configuration`'s `preference`). Empty on every row that
 *  promoted nothing, which is every row with no annotation. */
export const promotedValues = (values: ReadonlyArray<PolicyReading>): ReadonlyArray<PolicyReading> =>
  values.filter((one) => one.preference === true)

/** DOES THIS ROW PROMOTE ANYTHING, and is it running — one row's half of
 *  {@link promotingPlugins}, so the component that follows the roster can ask
 *  it per row and under a memo of its own (`./browser.tsx`) rather than
 *  subscribing one scope to every leaf of every plugin on the serve. */
export const promotesSettings = (plugin: BuiltPlugin): boolean =>
  plugin.running && promotedValues(rowValues(plugin)).length > 0

/** THE PLUGINS THAT PROMOTED ANYTHING AND ARE RUNNING NOW, in build order —
 *  the headings the preferences panel needs, discovered from the roster rather
 *  than by naming any plugin's package. A plugin that is off contributes no
 *  heading: its rows would draw nothing, and a heading drawn over nothing is
 *  the one thing this panel refuses. */
export const promotingPlugins = (roster: PluginRoster): ReadonlyArray<string> =>
  pluginRows(roster).filter(promotesSettings).map((plugin) => plugin.name)

/** WHAT THIS ROW DRAWS, as ONE reading — because two places ask it and they
 *  may not disagree: the row itself (which control, or the link) and the
 *  inspector's own `open(name)` (whether there is anything here to open at all).
 *
 *  `preferences` is the panel that draws a promoted leaf, held or absent — the
 *  second fact the rule needs, since a promoted leaf is away only while its
 *  plugin runs AND that panel is there to take it. */
export interface RowSettings {
  /** The leaves the row's detail still draws. */
  readonly knobs: ReadonlyArray<PolicyReading>
  /** Whether the one link stands in place of the promoted leaves. */
  readonly link: boolean
  /** Whether EVERY leaf the row declares is drawn in the other panel — nothing
   *  here to open, which is what sends `open(name)` there instead. */
  readonly allAway: boolean
}

export const rowSettings = (plugin: BuiltPlugin, preferences: PreferencesPanel | undefined): RowSettings => {
  const values = rowValues(plugin)
  const promoted = promotedValues(values)
  const away = plugin.running && preferences !== undefined && promoted.length > 0
  const knobs = away ? values.filter((one) => one.preference !== true) : values
  return { knobs, link: away, allAway: away && knobs.length === 0 }
}

/**
 * WHY THE CONTROLS WILL NOT MOVE — the reader is absent, the file is broken, or
 * a change is landing. The same sentence every knob's tooltip carries.
 *
 * THE THIRD REASON IS A GUARD, not a wait for a state to settle: a switch's
 * press can publish its new state before the browser has finished following it
 * (`@olai/web/client/wire.ts`'s `rosterChanging`). A change that moves a
 * surface replaces the socket once its replacement is open, and a `configure`
 * sent on the outgoing one is cut off at the handover — answered by nobody, so
 * the knob would sit `pending` and the write never happen. Measured when the
 * old socket closed first: with the guard in place the press waits and lands;
 * without it, 10 of 10 runs of `settings_panel`'s *An absent reader freezes
 * knobs and enabling it restores editing* lost the write, and the serve never
 * logged the call at all. `disabled` is how a press is refused here, and the
 * two things that costs are paid elsewhere rather than dropped: a draft lives
 * in the MOUNTED control and the rows are keyed (`./Panel.tsx`'s `Controls`,
 * `./PromotedRows.tsx`), and a caret the app takes is handed back by the app
 * that took it (`@olai/web/client/connection/PluginChange.tsx`'s card, up for
 * the change, moves no focus; the outage card, a modal `<dialog>`, hands back
 * what `showModal` blurred).
 */
export const configurationFrozen = (roster: PluginRoster, changing: boolean): string | undefined =>
  roster.configurationAvailable !== true ? configurationUnavailable
    : roster.configurationError !== undefined ? configurationBroken(roster.configurationFile)
    : changing ? "Applying the change…" : undefined

/** Static configuration protocol. Live readings are owned by the offering row. */
import { type Claims, fileKind, stemOf, customText, isRegular, UsageFailure, type WriteRequest, type Located, type Reading } from "@olai/format"
import { Schema, SchemaAST, type Stream } from "effect"
import { serviceTag } from "@olai/effect-cordis"

export const CONFIGURATION_FILE = "_olai/Settings.olai"
export const configurationUnavailable = "Settings can be edited when the configuration reader is running"
export const configurationBroken = (file: string | undefined): string => `Repair ${file ?? CONFIGURATION_FILE} before changing settings`
export const configurationFileIn = (claims: Claims, paths: Iterable<string>): string | undefined => [...paths]
  .filter(path => stemOf(claims, path).toLowerCase() === "settings" && claims.byKind.get(fileKind(claims, path) ?? "")?.holds === "nodes")
  .sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b))[0]

/** THE ONE ANNOTATION A DECLARATION ADDS TO A LEAF IT PROMOTES — see
 *  {@link preference}. Declared here so this module can READ it, and typed so a
 *  declaration that spells it by hand still type-checks. */
declare module "effect/Schema" {
  namespace Annotations {
    interface Annotations {
      /** Draw this leaf in the Preferences panel rather than the plugins panel. */
      readonly preference?: boolean | undefined
    }
  }
}

/**
 * MARK A CONFIG SCHEMA LEAF AS A PREFERENCE.
 *
 * A promoted leaf is drawn in the Preferences panel under a heading named after
 * its plugin, and moves out of the plugins panel while that plugin is running.
 * It is the same annotation style as `Schema.annotate({ description })`: the
 * flag travels on the reading this module decodes (`PolicyValue.preference`),
 * so the browser learns it from the roster and imports no plugin package. A
 * leaf without it behaves exactly as it did before.
 */
export const preference = <S extends Schema.Top>(self: S): S["Rebuild"] =>
  Schema.annotate({ preference: true })(self)

/**
 * WHAT KIND OF CONTROL A LEAF IS DRAWN AS, read off its schema.
 *
 * A `choice` with `other` is a list of words AND a typed value beside them:
 * a union of string literals with exactly one string arm. The words are the
 * list; anything else the string arm accepts is typed, and `expected` is that
 * arm's own check text, so a person reads what to type before the server
 * refuses it. The leaf's own decoder still decides every write.
 */
export type Control =
  | { readonly kind: "choice"; readonly options: ReadonlyArray<string>; readonly other?: { readonly expected?: string } }
  | { readonly kind: "switch" }
  | { readonly kind: "number"; readonly integer: boolean; readonly min?: number; readonly max?: number }
  | { readonly kind: "text"; readonly expected?: string }

const checksOf = (ast: SchemaAST.AST): ReadonlyArray<SchemaAST.Check<unknown>> => {
  const flatten = (check: SchemaAST.Check<unknown>): ReadonlyArray<SchemaAST.Check<unknown>> =>
    check._tag === "FilterGroup" ? [check, ...check.checks.flatMap(flatten)] : [check]
  return (ast.checks ?? []).flatMap(flatten)
}

const expectedOf = (ast: SchemaAST.AST): string =>
  checksOf(ast).map(check => check.annotations?.expected).filter((one): one is string => typeof one === "string").join("; ")

const isWord = (ast: SchemaAST.AST): ast is SchemaAST.Literal => ast._tag === "Literal" && typeof ast.literal === "string"

/** Describe the decoded leaf, independent of its string encoding/default. */
export const policyControl = (ast: SchemaAST.AST): Control => {
  const arms = ast._tag === "Union" ? ast.types : [ast]
  if (arms.every(isWord))
    return { kind: "choice", options: arms.map(one => String(one.literal)) }
  const words = arms.filter(isWord)
  const typed = arms.filter(one => !isWord(one))
  if (words.length > 0 && typed.length === 1 && typed[0]!._tag === "String") {
    const expected = expectedOf(typed[0]!)
    return { kind: "choice", options: words.map(one => String(one.literal)), other: expected === "" ? {} : { expected } }
  }
  if (arms.every(one => one._tag === "Boolean")) return { kind: "switch" }
  if (arms.every(one => one._tag === "Number")) {
    const checks = [...checksOf(ast), ...arms.flatMap(checksOf)]
    const bounds: { min?: number; max?: number } = {}
    for (const check of checks) {
      const representation = check.annotations?.representation
      if (representation === undefined) continue
      const payload = representation.payload as { minimum?: number; maximum?: number } | null
      if (["effect/schema/isBetween", "effect/schema/isGreaterThanOrEqualTo"].includes(representation.id) && typeof payload?.minimum === "number")
        bounds.min = Math.max(bounds.min ?? -Infinity, payload.minimum)
      if (["effect/schema/isBetween", "effect/schema/isLessThanOrEqualTo"].includes(representation.id) && typeof payload?.maximum === "number")
        bounds.max = Math.min(bounds.max ?? Infinity, payload.maximum)
    }
    return { kind: "number", integer: arms.every(one => checksOf(one).some(check => check.annotations?.representation?.id === "effect/schema/isInt")) || checksOf(ast).some(check => check.annotations?.representation?.id === "effect/schema/isInt"), ...bounds }
  }
  const expected = expectedOf(ast)
  return { kind: "text", ...(expected === "" ? {} : { expected }) }
}

/** A SWITCH AS THE FILE WRITES IT — the one spelling of its two words. The
 *  panel, the serve's enable write and the settings audit spell one with it;
 *  {@link switchValue} is the same two words read back. */
export const switchText = (on: boolean): "yes" | "no" => (on ? "yes" : "no")

/** ...AND READ: the value a switch's file word means, or `undefined` for any
 *  other text. {@link coerceLeaf} reads a declared switch with it, and the
 *  settings reader a plugin's own `on`. */
export const switchValue = (raw: string): boolean | undefined =>
  raw === switchText(true) ? true : raw === switchText(false) ? false : undefined

/** Both file reading and panel writes use the leaf's own decoder. */
export const coerceLeaf = (schema: Schema.ConstraintDecoder<unknown, never>, raw: string): unknown => {
  const control = policyControl(schema.ast)
  const input = control.kind === "number" ? (raw.trim() === "" ? NaN : Number(raw))
    : control.kind === "switch" ? (switchValue(raw) ?? raw) : raw
  const decode = Schema.decodeUnknownSync(schema)
  if (input === raw) return decode(raw)
  // Some declarations already own a string-to-value codec. Give that encoding
  // its ordinary input before adapting a bare number or boolean schema.
  try { return decode(raw) } catch { return decode(input) }
}

export interface PolicyValue {
  readonly key: string
  readonly value: unknown
  readonly setBy: "vault" | "default"
  readonly says: string
  readonly control: Control
  /** The declaration marked this leaf a preference ({@link preference}): it is
   *  drawn under its plugin's heading in the Preferences panel. */
  readonly preference?: boolean
  readonly problem?: { readonly raw: string; readonly why: string }
}
export interface PolicyRow {
  readonly config: Readonly<Record<string, unknown>>
  readonly values: ReadonlyArray<PolicyValue>
  readonly on?: boolean
  readonly node?: { readonly file: string; readonly id: string }
}
export interface Configuration {
  readonly nodes?: ReadonlyArray<Located>
  readonly revision: number
  readonly file?: string
  readonly broken?: string
  readonly rows: ReadonlyMap<string, PolicyRow>
}
export interface ConfigurationSource {
  readonly changes: Stream.Stream<Configuration>
  readonly current: () => Configuration
}
export const ConfigurationSource = serviceTag<ConfigurationSource>("configuration")

/**
 * THE CONFIGURATION A ROW FOLLOWS, INDEPENDENT OF WHO IS READING THE FILE.
 *
 * `ConfigurationSource` belongs to the settings row, so a follower naming it
 * directly unloads — and reports its row `waiting` — when that reader is off or
 * the directory has no `Settings.olai`. This is core's narrow broker over that
 * optional provider: `current` is the reader's last reading or `undefined`, and
 * `changes` replays the current reading, follows its revisions, and answers
 * `undefined` when the reader leaves. Followers keep their last value for that
 * absence, and compare readings themselves: the broker knows nothing about
 * which fields anybody follows.
 */
export interface ConfigurationWatch {
  readonly current: () => Configuration | undefined
  readonly changes: Stream.Stream<Configuration | undefined>
}
export const ConfigurationWatch = serviceTag<ConfigurationWatch>("configuration-watch")

/** The shared namespace walk, over the vault codec's already-decoded revision. */
export const configurationNodes = (reading: Pick<Reading, "set" | "derived">) => {
  const file = configurationFileIn(reading.derived.claims, reading.set.documents.map((doc) => doc.path))
  const broken = file === undefined ? undefined : reading.set.broken.find((one) => one.file === file)
  const nodes = file === undefined || broken !== undefined ? [] : reading.derived.nodes.filter(isRegular).filter((one) => one.file === file)
  return { file, broken, nodes }
}

export const configurationNode = (nodes: ReadonlyArray<Located>, name: string, formerly?: string) => {
  const top = nodes.filter(isRegular)
  return top.find(({ node }) => node.parent === undefined && node.title === name)
    ?? (formerly === undefined ? undefined : top.find(({ node }) => node.parent === undefined && node.title === formerly))
}

/** THE WORD EACH ROW HAD, by the row's current name — the map a reader asks
 *  {@link configurationNode} with when a person's settings file may still say
 *  the old word. One reading of the modules' `formerly`, so the row's own
 *  reader and the composition root's edit path cannot build it differently. */
export const formerlyOf = (
  modules: ReadonlyArray<{ readonly name: string; readonly formerly?: string }>,
): ReadonlyMap<string, string> => new Map(modules.flatMap((one) =>
  one.formerly === undefined ? [] : [[one.name, one.formerly] as const]))

/** Decode each leaf independently, preserving valid siblings when one is bad.
 * Numeric/boolean properties are text in an outline; the schema's default
 * supplies their representation. The schema remains the validity check. */
export const decodePolicy = (
  schema: Schema.ConstraintDecoder<unknown, never>,
  nodes: ReadonlyArray<Located>,
  node: Located | undefined,
  warn: (key: string, value: string, why: string) => void,
  prefix = "",
): { config: Record<string, unknown>; values: PolicyValue[] } => {
  const defaults = Schema.decodeUnknownSync(schema)({}) as Record<string, unknown>
  if (schema.ast._tag !== "Objects") throw new Error("a policy declaration must be a struct")
  const config: Record<string, unknown> = {}
  const values: PolicyValue[] = []
  for (const field of schema.ast.propertySignatures) {
    const key = String(field.name)
    const full = prefix + key
    const declaration = Schema.make(field.type) as Schema.ConstraintDecoder<unknown, never>
    if (field.type._tag === "Objects") {
      const child = node === undefined ? undefined : nodes.filter(isRegular).find((one) => one.node.parent === node.node.id && one.node.title === key)
      const nested = decodePolicy(declaration, nodes, child, warn, full + ".")
      config[key] = nested.config
      values.push(...nested.values)
      continue
    }
    const raw = node !== undefined && isRegular(node) ? customText(node.node, key) : undefined
    let value = defaults[key]
    let setBy: "vault" | "default" = "default"
    let problem: PolicyValue["problem"]
    if (raw !== undefined) {
      try {
        value = coerceLeaf(declaration, raw)
        setBy = "vault"
      } catch (error) {
        problem = { raw, why: (error instanceof Error ? error.message : String(error)) }
        warn(full, raw, problem.why)
      }
    }
    config[key] = value
    values.push({ key: full, value, setBy, says: SchemaAST.resolveDescription(field.type) ?? "", control: policyControl(field.type), ...(SchemaAST.resolveAt<boolean>("preference")(field.type) === true ? { preference: true } : {}), ...(problem === undefined ? {} : { problem }) })
  }
  return { config, values }
}

export type EnvironmentReading =
  | { readonly key: string; readonly kind: "secret"; readonly set: boolean; readonly says: string }
  | { readonly key: string; readonly kind: "resource"; readonly set: boolean; readonly says: string; readonly value?: string; readonly source?: "wrapper" }

/** Redact before publishing any reading. Secret arms never acquire a value key. */
export const environmentReadings = (
  declarations: ReadonlyArray<{ readonly key: string; readonly secret: boolean; readonly says: string }>,
  vars: Readonly<Record<string, string | undefined>>,
): ReadonlyArray<EnvironmentReading> => declarations.map(({ key, secret, says }) => {
  const value = vars[key]?.trim()
  const set = value !== undefined && value !== ""
  return secret ? { key, kind: "secret", set, says }
    : { key, kind: "resource", set, says, ...(set ? { value: publicResource(value) } : {}), ...(vars.OLAI_WRAPPER_DEFAULTS?.split(",").includes(key) ? { source: "wrapper" as const } : {}) }
})

/** URL userinfo is credential material even on an otherwise public resource. */
const publicResource = (value: string): string => {
  try {
    const url = new URL(value)
    if (url.username === "" && url.password === "") return value
    url.username = ""
    url.password = ""
    return url.toString()
  }
  catch { return value }
}

/** Resolve a declared leaf and build one ordinary write. Missing ancestors are
 * captured together, so validation cannot leave an empty section behind. */
export const policyEdit = (
  schema: Schema.ConstraintDecoder<unknown, never> | undefined,
  nodes: ReadonlyArray<Located>, node: Located | undefined,
  file: string | undefined, name: string, key: string, value: string | null,
): WriteRequest | undefined => {
  const parts = key.split(".")
  let ast = schema?.ast
  for (const part of parts) {
    ast = ast?._tag === "Objects" ? ast.propertySignatures.find(field => field.name === part)?.type : undefined
  }
  if (ast === undefined || ast._tag === "Objects")
    throw new UsageFailure({ reason: `No editable setting "${key}" is declared by "${name}".` })
  if (value !== null) {
    try { coerceLeaf(Schema.make(ast) as Schema.ConstraintDecoder<unknown, never>, value) }
    catch (error) { throw new UsageFailure({ reason: (error instanceof Error ? error.message : String(error)) }) }
  }
  const leaf = parts.pop()!
  type Seed = { title: string; props?: Record<string, string>; children?: ReadonlyArray<Seed> }
  const seed = (titles: ReadonlyArray<string>): Seed => ({ title: titles[0]!,
    ...(titles.length === 1 ? { props: { [leaf]: value! } } : { children: [seed(titles.slice(1))] }),
  })
  if (node === undefined) {
    if (value === null) return undefined
    const tree = seed([name, ...parts])
    return file === undefined ? { op: "create", file: CONFIGURATION_FILE, seed: tree } : { op: "add", file, ...tree }
  }
  let at = node
  for (let index = 0; index < parts.length; index++) {
    const child = nodes.filter(isRegular).find(one => one.node.parent === at.node.id && one.node.title === parts[index])
    if (child === undefined) return value === null ? undefined : { op: "add", parent: at.node.id, ...seed(parts.slice(index)) }
    at = child
  }
  return { op: "prop", id: at.node.id, key: leaf, value }
}

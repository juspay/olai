/**
 * WHAT A LOG LINE MAY SAY OF GOOGLE'S ANSWER — the names Google's own pages
 * give an answer's parts, the one key olai makes itself (`text`, an answer that
 * was prose), Google's names for a reason or a choice, and counts.
 *
 * An answer that is not what Google's page shows is exactly when a key or a
 * value is least known: it may be keyed by an address, an id or a subject. So
 * any other key is counted by what it holds and never named, a reason that is
 * not one of Google's names is "another reason", and a choice that is not one
 * of Google's six is "another choice".
 */

/** A set of names a line may print. */
export type Names = Readonly<Record<string, true>>

export const namesOf = (...names: ReadonlyArray<string>): Names => Object.fromEntries(names.map((name) => [name, true]))

/** What a value is, in words with none of it. */
const holding = (value: unknown): string =>
  value === null ? "nothing"
  : Array.isArray(value) ? "a list"
  : typeof value === "object" ? "an object"
  : typeof value === "string" ? "a text"
  : typeof value === "number" ? "a number"
  : typeof value === "boolean" ? "a yes or no"
  : "something else"

/** The keys of `records` as a line may say them: each key in `names` by its
 *  name, in the order first met, and every other key counted by what it
 *  holds. */
export const keysSaid = (records: ReadonlyArray<Readonly<Record<string, unknown>>>, names: Names): ReadonlyArray<string> => {
  const named = new Set<string>()
  const others = new Map<string, number>()
  for (const record of records) {
    for (const [key, value] of Object.entries(record)) {
      if (Object.hasOwn(names, key)) named.add(key)
      else others.set(holding(value), (others.get(holding(value)) ?? 0) + 1)
    }
  }
  return [...named, ...[...others].map(([what, count]) => `${count} other ${count === 1 ? "key" : "keys"} holding ${what}`)]
}

/** The six choices Google's page "Handle user approvals with form
 *  elicitation" names. */
const CHOICES = namesOf("ALLOW_ONCE", "DENY_ONCE", "ALLOW_TOOL_ALWAYS", "ALLOW_RESOURCE_ALWAYS", "ALLOW_AUDIENCE_ALWAYS", "ALLOW_OWNER_ALWAYS")

/** A choice by Google's own name for it, such as `ALLOW_ONCE`; anything else,
 *  an upper-case id or word included, is "another choice". */
export const choiceSaid = (choice: string): string => Object.hasOwn(CHOICES, choice) ? choice : "another choice"

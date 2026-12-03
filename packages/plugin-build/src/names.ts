/**
 * THE SENTENCE FOR A NAME A BOUND MODULE DOES NOT HAVE — and Solid 1's names,
 * which are the ones a person is about to write.
 *
 * A plugin's imports are bound by destructuring (`./bind.ts`): `import {
 * onMount } from "solid-js"` becomes `const { onMount } = <the app's Solid>`.
 * A name the module does not have destructures to `undefined`, the build
 * succeeds, the plugin turns on, and it throws where it uses the name — for a
 * face, inside a page somebody was reading. Solid 2 renamed or removed a dozen
 * names that a plugin written from older docs uses, so `./bind.ts` refuses such
 * a name when the plugin is built, with the sentence below.
 *
 * WHICH names each module has is the CALLER's to say ({@link buildPlugin}'s
 * `exported`): this package names the modules it binds and imports none of
 * them (`package.json`'s note on dependencies).
 */

/**
 * SOLID 1's NAMES, and what Solid 2 has instead — each with the words that say
 * what to write. From Solid's own list of what changed (`solid-js`'s
 * `CHEATSHEET.md`, "What changed from 1.x"). A test holds that none of these is
 * a name Solid 2 exports, so the table only ever explains a refusal.
 */
export const SOLID_1: Readonly<Record<string, string>> = {
  onMount: "write onSettled, which runs once the component is on the page and returns its cleanup",
  on: "give createEffect two functions: the first reads what the effect depends on, the second does the work",
  createComputed: "derive the value with createMemo, or with createSignal given a function",
  batch: "writes already land together on the next flush, and flush() applies them at once",
  createSelector: "write createProjection, or createStore given a function",
  createResource: "return the promise from createMemo and draw it inside <Loading>",
  Index: "write <For keyed={false}>",
  indexArray: "write mapArray",
  mergeProps: "write merge",
  splitProps: "write omit",
  unwrap: "write snapshot",
  produce: "store setters already take a draft to change in place",
  createMutable: "write createStore, whose setters take a draft",
  modifyMutable: "write createStore, whose setters take a draft",
  Suspense: "write <Loading>",
  SuspenseList: "write <Reveal>",
  ErrorBoundary: "write <Errored>",
  startTransition: "transitions are built in: read isPending, or draw <Loading>",
  useTransition: "transitions are built in: read isPending, or draw <Loading>",
  equalFn: "write isEqual",
  getListener: "write getObserver",
  onError: "draw <Errored>, or give the effect an error option",
  catchError: "draw <Errored>, or give the effect an error option",
  observable: "push values out from a createEffect",
  resetErrorBoundaries: "an <Errored> boundary heals on its own once what it holds stops throwing, so there is nothing to reset",
}

/** The two halves a plugin is built as, and what each module exports to each
 *  — the caller's reading ({@link buildPlugin}'s `exported`). */
export type ExportLists = Readonly<Record<"server" | "browser", ReadonlyMap<string, ReadonlySet<string>>>>

/**
 * WHY `name` IS NOT ONE `spec` HAS, as the sentence a refusal carries — and
 * the sentence points where the fix is, because each of these has a different
 * one:
 *
 * - a DEFAULT import: the person never wrote the word "default", so the
 *   sentence says the module has none and how its names are imported;
 * - a name the module gives the OTHER half (`Slots` in `server.ts`): the
 *   spelling is right and the file is wrong, so it says which half this is;
 * - a Solid 1 name: what Solid 2 writes instead;
 * - anything else: check the spelling.
 *
 * `half` is the half being built, and `elsewhere` whether the other half's
 * copy of the module has the name.
 */
export const notExported = (spec: string, name: string, half: "server" | "browser", elsewhere: boolean): string => {
  if (name === "default") {
    return `${spec} has no default export, so this plugin would fail where it uses what it imported. `
      + `Import the names you use in braces, as in import { … } from "${spec}".`
  }
  if (elsewhere) {
    const other = half === "server" ? "browser" : "server"
    return `"${name}" is a name ${spec} gives the ${other} half, and this file is built for the ${half} half. `
      + `Use it in the ${other} half, or move the code that needs it there.`
  }
  const instead = spec === "solid-js" ? SOLID_1[name] : undefined
  return `"${name}" is not a name ${spec} has, so this plugin would fail where it uses it. `
    + (instead === undefined
      ? `Check the spelling against what ${spec} exports.`
      : `It is Solid 1's: in Solid 2, ${instead}.`)
}

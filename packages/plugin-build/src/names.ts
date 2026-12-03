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
}

/** WHY `name` IS NOT ONE `spec` HAS, as the sentence a refusal carries. */
export const notExported = (spec: string, name: string): string => {
  const instead = spec === "solid-js" ? SOLID_1[name] : undefined
  return `"${name}" is not a name ${spec} has, so this plugin would fail where it uses it. `
    + (instead === undefined
      ? `Check the spelling against what ${spec} exports.`
      : `It is Solid 1's: in Solid 2, ${instead}.`)
}

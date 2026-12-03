/**
 * AN EFFECT'S FUNCTION RETURNS ITS CLEANUP OR NOTHING — checked at the source,
 * because the type checker cannot be relied on to.
 *
 * Solid 2.0.4 has a production-only freeze (solidjs/solid#5208, fixed by
 * #5209 and not yet released): when an effect's second function — or the one
 * an `onSettled` runs — returns something that is not a function, every later
 * update stops one run later, and nothing on the page says why. `tsc` refuses
 * the common spellings (a number, a setter's result, a promise) but not a
 * returned `any`, and an expression body returns whatever its expression is
 * without anybody having decided that it should.
 *
 * So the rule of the port (`.waterfall/plan.md`, section 4: "Effect functions
 * are written with a block body") is held here, over every source this tree
 * ships:
 *
 *   - the function an effect or `onSettled` is handed inline has a BLOCK body;
 *   - and it never `return`s a call. A cleanup is returned as a function
 *     written there (`return () => { … }`) or as a name the body made
 *     (`const leave = join(…); return leave`), so what is returned is a
 *     decision the reader can see.
 *
 * The effects are `createEffect` and `createRenderEffect` (their second
 * argument) and `createTrackedEffect` and `onSettled` (their first). A
 * function passed by name is not read: its own body is where it is written,
 * and an inline arrow is where an expression body slips in.
 */
import { describe, expect, test } from "bun:test"
import ts from "typescript"

import { isBench, TREE } from "./tree.testlib.ts"

/** Which argument of each call is the effect's own function. */
const EFFECT_ARGUMENT: Readonly<Record<string, number>> = {
  createEffect: 1,
  createRenderEffect: 1,
  createTrackedEffect: 0,
  onSettled: 0,
}

/** A `return` of a call in this function's own body — not in a function
 *  nested inside it, whose returns are its own. */
const returnsACall = (body: ts.Block): ts.ReturnStatement | undefined => {
  let found: ts.ReturnStatement | undefined
  const visit = (node: ts.Node): void => {
    if (found !== undefined || ts.isFunctionLike(node)) return
    if (ts.isReturnStatement(node) && node.expression !== undefined) {
      let expression = node.expression
      while (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression)
        || ts.isNonNullExpression(expression) || ts.isSatisfiesExpression(expression)) expression = expression.expression
      if (ts.isCallExpression(expression) || ts.isNewExpression(expression) || ts.isAwaitExpression(expression)) found = node
    }
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(body, visit)
  return found
}

/** Every effect function in one file that breaks the rule, as
 *  `line: why — the call`. */
export const refusedEffects = (file: string, text: string): ReadonlyArray<string> => {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const refused: string[] = []
  const lineOf = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const at = EFFECT_ARGUMENT[node.expression.text]
      const fn = at === undefined ? undefined : node.arguments[at]
      if (fn !== undefined && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) {
        const call = node.expression.text
        if (!ts.isBlock(fn.body)) refused.push(`${lineOf(fn)}: ${call}'s function has an expression body`)
        else {
          const returned = returnsACall(fn.body)
          if (returned !== undefined) refused.push(`${lineOf(returned)}: ${call}'s function returns a call`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return refused
}

describe("an effect's function returns its cleanup or nothing", () => {
  // THE DEFAULT 5 s IS A LANE'S CLOCK, NOT THIS TEST'S: it parses every
  // source this tree ships, and a Linux host running the other test shard and
  // e2e beside it can take longer than that. The reading is the claim; a
  // timeout says nothing about it (see `browser-slots.test.ts`'s 60 s).
  test("every source this tree ships keeps the rule", () => {
    const refused = TREE.sources
      .filter((source) => /\.tsx?$/.test(source.file) && !isBench(source.file))
      .flatMap((source) => refusedEffects(source.file, source.text).map((why) => `${source.file}:${why}`))
    expect(refused).toEqual([])
  }, 60_000)

  // The check itself, on the shapes it exists to tell apart: what a person
  // writing an effect would write either way.
  test("an expression body and a returned call are refused; a cleanup written there is not", () => {
    const sample = [
      "createEffect(() => a(), (v) => setB(v))",
      "createEffect(() => a(), (v) => { return release(v) })",
      "onSettled(() => pane.mount(element))",
      "createRenderEffect(() => a(), (v) => { el.title = v })",
      "createEffect(() => a(), (v) => { const leave = join(v); return leave })",
      "onSettled(() => { const stop = listen(); return () => { stop() } })",
      "createEffect(() => a(), (v) => { const f = () => g(v); return f })",
    ].join("\n")
    expect(refusedEffects("sample.ts", sample)).toEqual([
      "1: createEffect's function has an expression body",
      "2: createEffect's function returns a call",
      "3: onSettled's function has an expression body",
    ])
  })
})

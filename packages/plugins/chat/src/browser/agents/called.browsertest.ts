/**
 * A page lending its node's title to the label (`./called.ts`'s `namesNode`),
 * at the end of its life. The registry outlives the page, so taking the title
 * back is a write, made in the cleanup the publishing effect returns
 * (kolu#2489); the development build's preload fails the test on any
 * diagnostic.
 */

import { afterAll, expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"

import { createDrawnTitles, holdDrawnTitles, namesNode } from "./called.ts"

const registry = createRoot((dispose) => ({ dispose, titles: createDrawnTitles() }))
const release = holdDrawnTitles(registry.titles)
afterAll(() => { release(); registry.dispose() })

const page = (id: string, title: () => string | null) =>
  createRoot((dispose) => { namesNode(() => id, title); return dispose })

test("a page going takes its title out", () => {
  const dispose = page("kitchen", () => "Kitchen")
  flush()
  expect(registry.titles.at("kitchen")).toBe("Kitchen")
  dispose()
  flush()
  expect(registry.titles.at("kitchen")).toBeNull()
})

test("a title that changes replaces the page's entry, and one that goes takes it out", () => {
  const [title, setTitle] = createSignal<string | null>("Garden")
  const dispose = page("garden", title)
  flush()
  setTitle("Back garden")
  flush()
  expect(registry.titles.at("garden")).toBe("Back garden")
  setTitle(null)
  flush()
  expect(registry.titles.at("garden")).toBeNull()
  dispose()
  flush()
})

test("a page dropped before it settled published nothing", () => {
  page("attic", () => "Attic")()
  flush()
  expect(registry.titles.at("attic")).toBeNull()
})

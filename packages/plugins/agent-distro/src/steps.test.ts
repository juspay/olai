/**
 * The real steps' own decisions, with no network and no Nix: which copy the
 * index read chooses when the `nix` program and the store disagree on
 * version, and what the disk says is held.
 */

import { mkdtemp, mkdir, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, test } from "bun:test"

import { latestOf, type Probes, realSteps } from "./steps.ts"

const ENTRY = {
  rev: "0123456789abcdef0123456789abcdef01234567",
  ia: "/nix/store/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-pi",
  ca: "/nix/store/cccccccccccccccccccccccccccccccc-pi",
}

const BAKED = { index: "https://index.example/agent-distro", cache: "https://cache.example", key: "cache.example-1:KEY" }

/** A machine whose `nix` program and store answer the given versions. */
const probes = (program: string, store: string | null): Probes => ({
  host: async () => ({ system: "x86_64-linux", nixVersion: program }),
  store: async () => ({ ok: true, value: store }),
  fetchText: async () => ({ status: 200, text: JSON.stringify(ENTRY) }),
})

const latest = (program: string, store: string | null) =>
  latestOf(BAKED, probes(program, store))("pi", AbortSignal.timeout(5_000))

describe("which copy the index read chooses", () => {
  test("a newer store than the `nix` program: the signed copy, named by the store's version", async () => {
    const chosen = await latest("2.34.8", "2.35.6")
    expect(chosen).toEqual({
      ok: true,
      value: {
        storePath: ENTRY.ia,
        signed: { key: BAKED.key, because: expect.stringContaining("its Nix 2.35.6") },
      },
    })
  })

  test("an older store than the `nix` program: the content-addressed copy the store verifies", async () => {
    expect(await latest("2.35.6", "2.34.8")).toEqual({ ok: true, value: { storePath: ENTRY.ca } })
  })

  test("a store that names no version: the signed copy", async () => {
    const chosen = await latest("2.34.8", null)
    expect(chosen.ok && chosen.value.storePath).toBe(ENTRY.ia)
  })

  test("not published for this machine: the index's 404, marked as such", async () => {
    const read = latestOf(BAKED, { ...probes("2.34.8", "2.34.8"), fetchText: async () => ({ status: 404, text: "" }) })
    const chosen = await read("agy", AbortSignal.timeout(5_000))
    expect(chosen).toMatchObject({ ok: false, unpublished: true })
    expect(chosen.ok ? "" : chosen.why).toContain("agent-distro publishes no agy for x86_64-linux")
  })
})

describe("what the disk says is held", () => {
  let state = ""
  afterEach(async () => {
    if (state !== "") await rm(state, { recursive: true, force: true })
  })

  test("the record names the copy the held root points at, and a look's stamp moves no root", async () => {
    state = await mkdtemp(join(tmpdir(), "agent-distro-"))
    const steps = realSteps(state, BAKED)
    const one = "/nix/store/11111111111111111111111111111111-pi"
    const two = "/nix/store/22222222222222222222222222222222-pi"
    await steps.held.note({ name: "pi", path: one, version: "1.0", fetchedAt: 1, checkedBy: "a", lookedAt: null })
    await steps.held.note({ name: "pi", path: two, version: "2.0", fetchedAt: 2, checkedBy: "b", lookedAt: null })
    // The root is the one thing `hold` asks Nix for; written by hand here.
    await mkdir(join(state, "roots", "held"), { recursive: true })
    await symlink(two, join(state, "roots", "held", "pi"))
    await steps.held.looked("pi", 99)
    expect(await steps.held.read("pi")).toEqual({
      name: "pi",
      path: two,
      version: "2.0",
      fetchedAt: 2,
      checkedBy: "b",
      lookedAt: 99,
    })
    expect((await steps.held.load()).map((record) => record.path)).toEqual([two])
  })

  test("a held copy with no notes reads as checked by no build", async () => {
    state = await mkdtemp(join(tmpdir(), "agent-distro-"))
    const steps = realSteps(state, BAKED)
    await mkdir(join(state, "roots", "held"), { recursive: true })
    await symlink("/nix/store/33333333333333333333333333333333-pi", join(state, "roots", "held", "pi"))
    expect((await steps.held.read("pi"))?.checkedBy).toBe("")
  })

  test("every lease root is a fresh one", () => {
    const steps = realSteps("/state", BAKED)
    const path = "/nix/store/44444444444444444444444444444444-pi"
    expect(steps.roots.lease(path)).not.toBe(steps.roots.lease(path))
  })
})

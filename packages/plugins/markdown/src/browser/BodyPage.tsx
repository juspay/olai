/** Shared read-only page chrome. Every live value is handed in by the page
 * component that declared it; this module owns no client or directory holder. */
import { createMemo, onSettled, Show, Switch, Match } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { Directory } from "olai-plugin-vault/file-state"
import { useHere, useRouter } from "olai-plugin-navigation/routing"
import type { Route } from "olai-plugin-navigation/routes"
import { samePageRequest, type DocumentPageRequest, type PageReading } from "@olai/format"
import { TESTID as NAV } from "olai-plugin-navigation/testids"
import { TESTID as UI } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "../testids.ts"
import { Empty } from "@olai/web/client/Empty.tsx"
import { only } from "@olai/web/client/narrow.ts"
import { CLEARANCE, PAGE_INSET } from "olai-plugin-layout/clearance"
import { documentRequest } from "olai-plugin-markdown/document-route"
import { Referrers } from "olai-plugin-markdown/referrers"
import type { ReferrerMemory } from "@olai/ui-primitives/referrer-memory.ts"

export function BodyPage(props: {
  readonly directory: Directory
  /** The referrers section's open-state memory — this page draws the shared
   *  section under its body, and the memory is the declared browser service
   *  this plugin offers (`./index.ts`'s `referrerMemory`). The four body-page
   *  hosts read it through their own private holder and hand it in here, the
   *  same way they hand in `directory`. `undefined` is a
   *  serve with no markdown row mounted: the section draws collapsed, which
   *  is the same nothing the memory had to say. */
  readonly memory: ReferrerMemory | undefined
  readonly Body: (props: { readonly file: string }) => JSX.Element
}) {
  const here = useHere(), navigation = useRouter()
  // A pane closing publishes the shorter list in the flush that disposes this
  // drawing: the slot can be gone while this is asked one last time, and a
  // page on its way out shows the page it had.
  const route = createMemo<Route>((was) => navigation.panes()[here()]?.route() ?? was!)
  const request = createMemo<DocumentPageRequest | null>(() => documentRequest(props.directory.claims(), route()), {
    equals: (a, b) => a === null || b === null ? a === b : samePageRequest(a, b),
  })
  const reading = props.directory.bodyPage(request)
  const page = createMemo<PageReading | undefined>(previous => reading() ?? previous)
  const file = () => request()?.address.path
  onSettled(navigation.report(here, () => ({ file: file(), title: file() })))
  return <main class={`flex min-w-0 flex-1 flex-col overflow-x-clip ${PAGE_INSET} pb-16 ${CLEARANCE} md:pb-10`}
    data-testid={NAV.pane} data-pane={String(here())}
    data-pane-focused={here() === navigation.focusIndex() ? "true" : undefined}
    data-href={navigation.routes.href(route())} onPointerDown={() => navigation.focus(here())}>
    <Show when={page()?.shows} fallback={<p class="m-0 py-8 text-muted">Loading…</p>}>
      {shows => <Switch>
        <Match when={only(shows(), "nothing")}>{missing => <Empty testid={UI.nothing} line="Page not found" detail={`There is no ${props.directory.claims().byKind.get(missing().sought)?.noun ?? "file"} named ${missing().requested}.`} />}</Match>
        <Match when={only(shows(), "document")}>{doc => <Show when={doc().file} keyed>{path =>
          <section data-testid={TESTID.documentPage} data-file={path}>
            <header class="mb-8"><h1 class="m-0 max-w-full break-all font-mono text-body tracking-tight text-muted">{path}</h1></header>
            <props.Body file={path} />
            <Referrers file={path} reading={page} claims={props.directory.claims()} href={navigation.routes.href} memory={props.memory} />
          </section>
        }</Show>}</Match>
      </Switch>}
    </Show>
  </main>
}

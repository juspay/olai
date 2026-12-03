/** Document-page metadata context. No outline editor or outline reading owns it. */
import { createContext, useContext, type Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { PageReading } from "@olai/format"
const Context = createContext<Accessor<PageReading | undefined> | null>(null)
export function DocumentReading(props: { readonly value: Accessor<PageReading | undefined>; readonly children: JSX.Element }) {
  return <Context value={props.value}>{props.children}</Context>
}
export const useDocumentReading = () => useContext(Context) ?? (() => undefined)

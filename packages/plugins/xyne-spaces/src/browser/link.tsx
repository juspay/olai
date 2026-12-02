/**
 * THE LINK, as this tab holds it — ONE subscription, for the pill.
 */

import { type Accessor, createContext, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"

import { SPACES_UNDIALED, type SpacesLink } from "../wire.ts"

const LinkContext = createContext<Accessor<SpacesLink>>(() => SPACES_UNDIALED)

export function LinkProvider(props: {
  readonly link: Accessor<SpacesLink | undefined>
  readonly children: JSX.Element
}): JSX.Element {
  const link: Accessor<SpacesLink> = () => props.link() ?? SPACES_UNDIALED
  return <LinkContext value={link}>{props.children}</LinkContext>
}

export const useLink = (): Accessor<SpacesLink> => useContext(LinkContext)

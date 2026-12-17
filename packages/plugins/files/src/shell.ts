/**
 * THE SHELL'S GEOMETRY, as the file tree reads it — held for the activation that
 * declared it.
 *
 * One verb: putting the room's list in view — the Files page on a phone — for
 * a new-file box opened from a page.
 *
 * It arrives on `layout.shell` (`olai-plugin-layout/contract`), declared on
 * ``./browser.tsx`'s `shell` component`.
 *
 * A COMPONENT AND NOT THIS ROW, and that is load-bearing: content runs under
 * another layout entirely (`olai-plugin-test-layout`,
 * `alternate_layout.feature`), so a row that waited for the shell would be a
 * row that could not. With no shell mounted the readings below answer exactly
 * what they answered before — a phone-width viewport, no thumb — and the
 * presses do nothing.
 */
import { heldService } from "@olai/ui-primitives/held.ts"
import type { Shell } from "olai-plugin-layout/contract"

const provider = heldService<Shell>()

/** Told by ``./browser.tsx`'s `shell` component`, for that activation. */
export const holdShell = provider.hold

/** Put the list in view — the Files page on a phone — so a box opened from a
 *  page (`files.state`'s `open`) is a box a person can see. */
export const revealList = (): void => provider.read()?.revealList()

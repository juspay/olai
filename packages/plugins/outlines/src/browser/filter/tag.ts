/**
 * A `#tag` in a title or a note, pressed.
 *
 * Workflowy's gesture, and the one it was always going to be: clicking a tag
 * filters the page to what carries it, ancestors kept
 * (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/viewing-web.md — "tag click lands with search, not
 * navigation"). Tags have been decorative since title-markdown precisely
 * because promising this before the filter machinery existed would have been a
 * pill that did nothing.
 *
 * It is a DELEGATED listener rather than a handler on the pill because the pill
 * is not a component: a title or a note reaches the page as HTML through
 * `innerHTML` (`@olai/markdown-ui`'s `tags.ts` writes it, `../NodeTitle.tsx`
 * and `../Note.tsx` hand it over), so its spans belong to nobody. That is the
 * same situation, and so the same answer, as a link inside rendered markdown —
 * one listener on the main pane (`../router.tsx`'s `followed` says why the
 * PANE and not the document). Which press is on a tag is the one reader
 * `@olai/markdown-ui`'s `tag-contract.ts` holds, which a document's page asks
 * too.
 *
 * The tag AS WRITTEN is what the filter gets, sigil and all: `#alice` and
 * `@alice` are two tags, and a filter of the bare name would quietly widen the
 * press into both namespaces plus every ordinary word that spells it.
 */
import { tagPressed } from "@olai/markdown-ui/tag-contract.ts"

/** Is this click on a tag pill? What a row's own title handler asks before it
 *  opens an editor, so one press does not both filter the page and put a caret
 *  in the line — the press belongs to the tag. */
export const onATag = (event: MouseEvent): boolean => tagPressed(event) !== null

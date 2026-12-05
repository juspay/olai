/**
 * THE HOST A CONVERSATION'S ROWS ARE LAID OUT IN, where it scrolls them itself:
 * everything such an area is, in one class, used by every host that scrolls
 * rows — the fold's pane (`./Transcript.tsx`) and the quick send box's two
 * turns (`../agents/say.tsx`). A host adds its padding and its floor, and
 * nothing that would make one area differ from the other.
 *
 * POSITIONED. A row carries labels for screen readers (`sr-only`, which is
 * `position: absolute`: a tool call's, a plan's, a speaker's), and an absolute
 * box is laid out against its nearest positioned ancestor. A scroller that is
 * not positioned lets those labels escape it, at their row's place in the
 * unscrolled content, and they make whatever is positioned further out scroll:
 * the quick send box grew a second scrollbar and thousands of pixels of
 * nothing that way. The labels are not patched one by one: the host owns
 * this, once.
 *
 * DOWN ONLY, with the app's scrollbar (`olai-scroll`, `@olai/appearance`'s
 * `chrome.css`): rows wrap, so nothing scrolls sideways, and the box's
 * scrollbar looks like the pane's.
 *
 * IT TAKES ITS ROOM (`flex-1`) and says nothing else about height: each host
 * is handed its room (a fold caps itself, the quick send box is given what
 * the palette's box has left), and its floor is the host's — a fold keeps
 * one tall enough for a link's preview card while one is open, the box
 * shrinks to nothing in a short window.
 */
export const READING_AREA = "relative flex-1 overflow-x-hidden overflow-y-auto overscroll-contain olai-scroll"

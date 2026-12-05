/**
 * THE HOST A CONVERSATION'S ROWS ARE LAID OUT IN, where it scrolls them itself:
 * the scroller and the positioned box at once.
 *
 * A row carries labels for screen readers (`sr-only`, which is
 * `position: absolute`: a tool call's, a plan's, a speaker's), and an absolute
 * box is laid out against its nearest positioned ancestor. A scroller that is
 * not positioned lets those labels escape it, at their row's place in the
 * unscrolled content, and they make whatever is positioned further out scroll:
 * the quick send box grew a second scrollbar and thousands of pixels of
 * nothing that way. So the two properties are one class, used by every host
 * that scrolls rows — the fold's pane (`./Transcript.tsx`) and the quick send
 * box's two turns (`../agents/say.tsx`) — and no host can be half of one. The
 * labels are not patched one by one: the host owns this, once.
 *
 * It says nothing about height: each host is handed its room (a fold caps
 * itself, the quick send box is given what the palette's box has left).
 */
export const READING_AREA = "relative overflow-y-auto overscroll-contain"

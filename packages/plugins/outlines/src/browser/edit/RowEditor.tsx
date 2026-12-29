import { createAfterGesture } from "@olai/web/client/after-gesture.ts"
import { useShown } from "olai-plugin-navigation/routing"
/**
 * The caret: a title being typed, a note being written, and what the last
 * write said back.
 *
 * **A text field, not a `contenteditable`** — the one design choice in this
 * file, and it follows from what a title IS. A title is one verbatim string
 * of text in a JSON record. What the page DRAWS is a rendering of it — inline
 * markdown and `#tags`, sanitised at view time (`../markdown/title.ts`) — and
 * that is the argument for a field rather than against it: a
 * `contenteditable` would be that rendered HTML, made editable, and every
 * keystroke would have to be turned back into the one string the record
 * actually holds. What it would cost is the rest of the file — an innerHTML
 * this app writes rather than sanitises, a caret that jumps when a live frame
 * re-renders the row underneath it, and paste arriving as somebody else's
 * markup. A field is one string in and one string out, and it gives us the
 * platform's own caret, selection, undo, IME and autofill for nothing.
 *
 * **A `<textarea>`, not an `<input>`, because a title WRAPS.** It runs onto a
 * second line wherever it is drawn (`../NodeLine.tsx`), and an `<input>` is
 * one line by definition: the moment the caret arrived, a title drawn on
 * three lines collapsed to one clipped line that scrolled sideways, and a
 * click on its second line landed nowhere near the word clicked (human
 * ruling, `long-outline-row-titles`; #591 listed it as a known limitation).
 * The textarea wraps exactly as the title it replaces did, in the same box.
 * WHAT IT DOES NOT BECOME is a place for a second line of text: a title holds
 * no newline, so Enter stays the row's key, and a line break that arrives any
 * other way — pasted, dropped, dictated — becomes a space, the way a text
 * `<input>` turns one, with the caret kept among the same words
 * ({@link oneLine}).
 *
 * The trade is visible and deliberate: WHILE YOU TYPE, a title reads as its
 * SOURCE — `**bold**` and `#tags` as they are written — and the rendering
 * comes back the moment you leave. That is honest, it is what the file will
 * say, and it is exactly the trade the note takes one level down, where a
 * textarea shows markdown until it closes.
 *
 * Styled to be invisible: the same font, size, weight, colour and leading as
 * the title it replaces, no border, no background, no ring, no resize handle.
 * A row must not jump when it becomes editable, so the field's box is the
 * title's box: it lies over a sizer that wraps exactly as the field does, and
 * the cell is as tall as the text in it — one line or five. A section keeps
 * its heavier type (`section`), or a top-level row would shrink the moment the
 * caret arrived.
 *
 * {@link DraftSaid} is drawn wherever an editor is, and that is why it lives
 * here rather than in the tree: a refusal must be visible for EVERY draft, and
 * two of the places a draft can be — a new row on an empty outline, a row whose
 * parent is folded — are places the tree draws no body under.
 */
import { TESTID } from "olai-plugin-outlines/testids"
import { createMemo, createEffect, createSignal, onCleanup, onSettled, Show } from "solid-js"

import { takingOfflineFocus } from "@olai/web/client/connection/focus.ts"
import { composingInput } from "@olai/web/client/composition.ts"
import { createCompletion } from "../complete/completing.tsx"
import { type Draft, type Slot, slotOf } from "./draft.ts"
import { useEditor } from "./editing.tsx"
import { bringStartIntoView } from "../reach.ts"
import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import { asksLine, type Caret, type EditAction, type EditField, editKey } from "@olai/web/client/keys.ts"

import { ROW_NOTE as AS_NOTE, ROW_TITLE, SECTION_TITLE } from "@olai/ui-primitives/touch.ts"
import { written, type Written } from "@olai/markdown-ui/insert.ts"

export function TitleEditor(props: {
  readonly slot?: Slot
  readonly text: string
  readonly onInput: (text: string) => void
  /** A key the completion did not take, and where to ask which of the
   *  title's lines a caret is on ({@link CaretLines}) — this editor's own
   *  sizer, handed over rather than found. */
  readonly onKey: (event: KeyboardEvent, lines: CaretLines) => void
  /** `left` is whether the caret went somewhere else, rather than the element
   *  being taken out of the document by a re-render — see `Editor.blur`. */
  readonly onBlur: (left: boolean) => void
  /** A new row that does not exist yet: it says so, so an empty line in the
   *  middle of a tree is not a mystery. */
  readonly placeholder?: string
  /** Where the caret goes when this editor OPENS, when the draft has an
   *  opinion — a split, a merge, an indent, or a click, the four after which the
   *  end of the text is the wrong place to be ({@link ./draft.ts}'s `caret`).
   *  Absent is the end of the text: the filler, a note, the move-to picker
   *  handing the row back. */
  readonly caret?: number
  /** This row is a section heading — the same fact {@link ../NodeLine.tsx}
   *  draws, so the field is the same type as the title it replaces. Absent
   *  is a row. */
  readonly section?: boolean
  /** The outline the row is written in — what a wikilink typed here is looked
   *  up from. Absent is the top of the directory. */
  readonly from?: string | undefined
  /** This editor holds the caret. A parked empty draft is a field so it
   *  can be clicked back into, but it must not take focus on mount — there
   *  is still only one caret. Absent is live, which is every other caller. */
  readonly active?: boolean
  /** The parked input was focused: put the caret here. */
  readonly onActivate?: () => void
  readonly onParkedInput?: (text: string) => void
  /**
   * The box takes the whole LINE it is drawn in rather than only the width of
   * the text in it — the two shapes this editor is drawn in, and the difference
   * is what each one IS.
   *
   * TRUE for a ghost (`./NewRow.tsx`): an empty line is what a person is about
   * to type in, so the box is the rest of that line and the placeholder has to
   * be readable inside it.
   *
   * ABSENT for a row's title (`../NodeLine.tsx`): the title is as wide as its
   * own words, so that the pilcrow and the facts after it are exactly where
   * they were before the caret arrived — a title that opened a full-width box
   * would push every one of them to the end of the line and back.
   */
  readonly fillsLine?: boolean
}) {
  const shown = useShown()
  const afterGesture = createAfterGesture()
  let element!: HTMLTextAreaElement

  /**
   * WHERE the caret is, as a signal — the one fact the input widgets need that
   * a draft does not carry.
   *
   * It is read off the element rather than tracked alongside it, because the
   * caret moves for reasons no handler here sees: a click in the middle of a
   * word, `Home`, a drag-selection, an IME. So every event that could have
   * moved it re-reads it, and the value is the element's own answer rather than
   * this component's arithmetic about what the last key should have done.
   *
   * WHICH MAKES THE ELEMENT THE ONE AUTHORITY. Every move of the selection is
   * heard from `selectionchange`; three places read sooner because they know
   * sooner: an input (the text moved now), a focus, and the two things in this
   * file that move the caret themselves — {@link takeCaret}, which puts it back
   * after a write redrew the row (hence the `then` below), and the
   * completion's `rewrite`. And a key offered to a list reads the field at
   * that moment (`../complete/completing.tsx`).
   */
  const [caret, setCaret] = createSignal(0)
  const readCaret = (): void => {
    setCaret(element.selectionStart ?? 0)
  }
  // EVERY MOVE THE BROWSER MAKES ITSELF, which is the one kind no handler here
  // sees land: a key's default action (`Home`, the arrows) moves the caret
  // after the key's own handlers have run, and a page's or a script's
  // `setSelectionRange` raises `select` only a task later, if at all for a
  // collapsed caret. `selectionchange` is the selection's own event; it is the
  // document's in every browser, so it is heard there and read only while this
  // field holds the focus.
  const followSelection = (): void => {
    if (document.activeElement === element) readCaret()
  }
  document.addEventListener("selectionchange", followSelection)
  onCleanup(() => document.removeEventListener("selectionchange", followSelection))

  /** Put `next` in the box, caret and all, and tell the draft as typing would
   *  — the parked box's way while it is parked. The ELEMENT first and the
   *  draft last: setting `value` moves the caret to the end, so the selection
   *  is set after the value is there. What a completion takes and what is typed
   *  at the caret by something that is not a key both come through here. */
  const rewrite = (next: Written): void => {
    // Dictation and a completion write through here; what they bring is held
    // to a title's one line, and the caret to the same place among the words.
    const text = oneLine(next.text)
    const at = oneLine(next.text.slice(0, next.caret)).length
    element.value = text
    element.setSelectionRange(at, at)
    setCaret(at)
    if (props.active === false) props.onParkedInput?.(text)
    else props.onInput(text)
  }

  takeCaret(() => element, {
    slot: props.slot,
    at: () => props.caret,
    then: readCaret,
    armed: () => props.active !== false,
    type: rewrite,
  })

  /** The three widgets, as one loop ({@link ../complete/completing.tsx}) — one
   *  hook, whose two members are the two jobs a field with a completion in it
   *  has: offer it the keys, and draw it. The rewrite is the DOM half: the
   *  field's value and its caret are set here, where the element is, and the
   *  draft is told in the same breath so the two cannot disagree about what the
   *  line says. */
  const editor = useEditor()
  const completion = createCompletion({
    // WHICH SLOT this field's dismissal is about, as an accessor: the answer
    // is the prop when it names one (a parked ghost names itself) and the
    // draft's otherwise — both read where the dismissal is, which is inside a
    // memo, rather than in this body where neither could ever update.
    dismissal: editor.completionDismissal(() => {
      if (props.slot !== undefined) return props.slot
      const held = editor.draft()
      return held === null ? undefined : slotOf(held)
    }),
    text: () => props.text,
    caret,
    readCaret,
    rewrite,
    // The two OPS a completion can cause, handed DOWN rather than reached for
    // — this is where the editor is, and `complete/` stays a primitive that
    // knows nothing about a draft.
    dated: (day) => editor.dated(day),
    mirrored: (target) => editor.mirrored(target),
    from: () => props.from ?? "",
  })
  /** The two facts the boxes below are classed by, each behind its own
   *  equality gate: both are read off props that are re-read on every frame
   *  the row's store publishes, and a class list is an ARRAY — a fresh one per
   *  run, which no equality can close over (Solid says so,
   *  UNSTABLE_MEMO_OUTPUT). Gated here, the class lists are not notified at
   *  all unless the answer actually moved. */
  const titleClass = createMemo(() => props.section === true ? SECTION_TITLE : ROW_TITLE)
  const fillsLine = createMemo(() => props.fillsLine === true)
  /** Which of the title's lines a selection is on, read against THIS editor's
   *  sizer — the same text wrapped at the same words. */
  let sizer!: HTMLSpanElement
  const lines: CaretLines = (start, end) => linesOfCaret(sizer, element, start, end)

  return (
    // `relative`, and the field keeps the cell it always had: the popup
    // hangs off this box (Kobalte's popper, portalled) so the row's own
    // geometry is untouched (../complete/Completions.tsx says why it is
    // not in flow).
    <span
      // A GRID whose one cell holds the sizer below and the field OVER it:
      // the cell is exactly as wide and as tall as the source, and nothing
      // measured it — a size in JS would be a number to keep in step with the
      // font. The sizer WRAPS as the field does, inside the width the title
      // had (`max-w-full`), so a long title is the same lines being typed as
      // it was being read, and the row keeps its height when the caret
      // arrives. `overflow-hidden` keeps anything the two disagree about by a
      // pixel from scrolling the pane sideways.
      //
      // `min-h-[1.5em]` because an EMPTY source draws no line box at all: the
      // cell would be nothing tall, the field (out of flow) would hang out of
      // the LINE and over whatever the row says under it —
      // and a title being retyped is empty for as long as it takes to type
      // (`outline_drafts_lifecycle.feature`'s refusal, which draws a line
      // there, is where this was found).
      //
      // ONE SHAPE FOR BOTH FACES. A line that fills its row (a blank being
      // typed) used to be the bare input as a flex item, and the row it
      // became was this grid — and the two sat on different baselines: an
      // input's baseline is its text centred in its box, a span's is the
      // font's own, and the difference was about two pixels of bullet moving
      // at every landing (`a_new_line_keeps_its_box.feature`). The grid's
      // SIZER is what the line aligns on in both cases now; a filling line
      // only grows the cell to the rest of the row (`flex-1`).
      //
      // THE FONT IS THE CELL'S, not only the field's. `1.5em` and the sizer's
      // width are both measured in this box's font, and a blank line draws
      // this cell straight in the row line (18px, the outline's) where a row
      // draws it in its title cell (the title's): the same `em` was two
      // heights, and a bullet aligned to a 27px cell's foot sat six pixels
      // under the one aligned to a 23px cell's baseline.
      class={[
        "relative inline-grid min-h-[1.5em] min-w-0 max-w-full overflow-hidden",
        titleClass(),
        { "flex-1": fillsLine() },
      ]}
    >
      {/* The sizer: the SOURCE, which is exactly what the field shows while
          it is open (`./RowEditor.tsx`'s header — a title reads as its markdown
          until the caret leaves it). `whitespace-pre-wrap break-words`, the
          textarea's own wrapping, so the two break their lines at the same
          words; `min-w-4` because an emptied title still has to be a box with
          a caret in it. It is also what the caret's LINE is read against
          ({@link linesOfCaret}, handed to the key handler as `lines`). */}
      <span
        ref={sizer}
        class="invisible col-start-1 row-start-1 min-w-4 whitespace-pre-wrap break-words"
        aria-hidden="true"
      >
        {/* A zero-width space when there is nothing to show: an empty span
            draws no line box and so has no baseline, and a grid with none
            aligns on its bottom edge — which put the bullet beside an empty
            line six pixels under the bullet beside a typed one. */}
        {props.text === "" ? "\u200B" : props.text}
      </span>
      <textarea
        ref={element}
        rows={1}
        // OUT of the grid, so the sizer alone decides the cell's size: a
        // textarea's own intrinsic size is `cols` by `rows`, and an in-flow
        // item would make the box at least that big whatever the title said.
        class={[
          "absolute inset-0 m-0 h-full w-full min-h-0 resize-none appearance-none overflow-hidden whitespace-pre-wrap break-words border-0 bg-transparent p-0 text-ink outline-none",
          titleClass(),
        ]}
        data-testid={TESTID.titleEditor}
        // A title in a textarea is still a LINE to a reader that sees only the
        // element (`@olai/web`'s `fieldOf`).
        data-line-field=""
        value={props.text}
        placeholder={props.placeholder}
        // `next`: Enter in a title ends this row and opens the one after it
        // (`./editing.tsx`'s split), which is the one thing on an outline that
        // a Next key means — the caret moves on to the following field. Not
        // `done`, which would say the box closes, and not `send`.
        //
        // A title is PROSE, so autocorrect and the capital stay as the
        // platform has them: this is where somebody writes a sentence. Only
        // the spell checker is off, and it was before this change — a red
        // underline running down a column of half-written lines is noise, and
        // the completion widget already underlines what it cares about.
        enterkeyhint="next"
        autocomplete="off"
        spellcheck="false"
        onBeforeInput={(event) => {
          // Only what can be refused and is not mid-composition: an IME's
          // input cannot be cancelled (its `preventDefault` does nothing, so
          // words written here as well would arrive twice), and is left to
          // `onInput`'s repair below.
          if (!event.cancelable || composingInput(event)) return
          // A NEW LINE IS NEVER TYPED INTO A TITLE. Enter is the row's key
          // (`keyHandler`), and every chord it does not claim — Alt+Shift+Enter
          // among them — would otherwise put a line break in a textarea.
          if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") {
            event.preventDefault()
            return
          }
          // Words with line breaks in them that land AT THE CARET — typed,
          // pasted, or a replacement the platform offers — are inserted with
          // the breaks made spaces, by the platform's own insertion, so undo
          // and the `input` event below stay the field's. Not a DROP: that
          // lands where it was dropped, which the insertion here would not
          // know (it writes at the selection), so a drop is the platform's
          // and `onInput` holds it to one line.
          if (AT_THE_CARET[event.inputType] !== true) return
          const data = event.data ?? event.dataTransfer?.getData("text/plain") ?? null
          if (data === null || !/[\r\n]/.test(data)) return
          event.preventDefault()
          if (!document.execCommand("insertText", false, oneLine(data))) {
            element.setRangeText(oneLine(data), element.selectionStart, element.selectionEnd, "end")
            element.dispatchEvent(new Event("input", { bubbles: true }))
          }
        }}
        onInput={(event) => {
          // ...and whatever brought a line break past the door above (a drop,
          // an extension, an IME) is held to one line here, the selection kept
          // over the same words: a textarea's value spells every line break
          // as one `\n`, and each becomes one space, so every offset stands
          // where it stood.
          const field = event.currentTarget
          if (/[\r\n]/.test(field.value)) {
            const { selectionStart, selectionEnd, selectionDirection } = field
            field.value = oneLine(field.value)
            field.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? undefined)
          }
          // FIRST of the two that hear a typed character: `selectionchange`
          // comes a task later, and the text moves now, so a trigger read
          // between them would pair the new text with the old caret.
          readCaret()
          // Activation can wait on the previous row's write. Keep these
          // keystrokes with the clicked slot while that write settles.
          if (props.active === false) {
            props.onParkedInput?.(event.currentTarget.value)
            return
          }
          props.onInput(event.currentTarget.value)
        }}
        onKeyDown={(event) => {
          if (props.active === false) return
          // The widget gets first refusal, and only over the keys it has an
          // answer for — see `Completion.key`. What it takes, it takes whole:
          // an arrow that walked the list must not also walk the outline.
          if (completion.key(event)) {
            event.preventDefault()
            event.stopPropagation()
            return
          }
          // A caret this key moves, by the row's handler or by the browser's
          // own default action, is heard from `selectionchange` (above).
          props.onKey(event, lines)
        }}
        onFocus={() => {
          // FIRST to hear where the caret is when the field takes the focus:
          // `selectionchange` is read only while the field holds it.
          readCaret()
          if (props.active === false) props.onActivate?.()
        }}
        onBlur={() => {
          if (takingOfflineFocus()) return
          const blur = props.onBlur
          // Removal fires blur before isConnected becomes false. Read after
          // Solid finishes this DOM update, when a redraw can be distinguished
          // from leaving the editor. Moving the same input may already have
          // restored its focus, in which case there was no departure at all.
          afterGesture(() => {
            if (shown() && document.activeElement !== element) blur(element.isConnected)
          })
        }}
      />
      <completion.Panel />
    </span>
  )
}

/**
 * The note, as the text it is.
 *
 * A `desc` is one verbatim markdown string, so a textarea is the honest
 * editor: what is typed is what is stored, and the rendering comes back when
 * it closes. It grows with its content because a note is usually two lines and
 * occasionally twenty, and a fixed box would be wrong for both.
 *
 * INLINE, and styled as the note rather than as a control (human, on sight of
 * the first shape: a monospace box under the row is ugly, and it is also a
 * lie — it says "form field" where the page says "the note"). Same size, same
 * muted tone, same place, no border and no background: what changes when the
 * caret arrives is that the markdown stops being rendered and starts being
 * text, which is exactly the trade the title takes one line up.
 */
export function DescEditor(props: {
  readonly text: string
  readonly onInput: (text: string) => void
  readonly onKey: (event: KeyboardEvent) => void
  readonly onBlur: (left: boolean) => void
  /** Where the caret goes when this editor OPENS, when the draft has an
   *  answer — {@link takeCaret}'s contract; a click measured in the note's
   *  clamped line is the one call that has one ({@link ../NodeBody.tsx}).
   *  Absent is the end, which is where a note's text always ends up being
   *  continued. */
  readonly caret?: number
}) {
  const shown = useShown()
  const afterGesture = createAfterGesture()
  let element!: HTMLTextAreaElement
  takeCaret(() => element, {
    at: () => props.caret,
    then: () => grow(element),
    type: (next) => {
      element.value = next.text
      element.setSelectionRange(next.caret, next.caret)
      grow(element)
      props.onInput(next.text)
    },
  })

  return (
    <textarea
      ref={element}
      class={`mt-0.5 mb-1 block w-full resize-none overflow-hidden border-0 bg-transparent p-0 outline-none ${AS_NOTE}`}
      data-testid={TESTID.descEditor}
      rows={2}
      value={props.text}
      onInput={(event) => {
        grow(event.currentTarget)
        props.onInput(event.currentTarget.value)
      }}
      onKeyDown={(event) => props.onKey(event)}
      onBlur={() => {
        if (takingOfflineFocus()) return
        afterGesture(() => { if (shown() && document.activeElement !== element) props.onBlur(element.isConnected) })
      }}
    />
  )
}

/**
 * WHERE the two lines sit — under the editor, in the row's own type size. The
 * one thing about them that is this file's, for {@link SaidLine}'s reason: a
 * said-line's mood is one decision for the whole client, and where it hangs is
 * the caller's.
 */
const UNDER_EDITOR = "mt-0.5 mb-1 text-body leading-snug"

/**
 * What the last write said, under the editor it was typed in.
 *
 * NAMED FOR ITS SURFACE, the way `../menu/MenuSaid.tsx` and `./UndoSaid.tsx`
 * are, because `Said` alone is the TYPE every one of these lines carries
 * (`../saying.ts`) — a rule `packages/web/README.md` states and this file was
 * the one place breaking.
 *
 * Two moods, one line, because they are two halves of one question — did that
 * land, and is there anything to know about it:
 *
 *   - a REFUSAL, which is why the text is still here. The draft holds it and
 *     the reason is beside it, because a refusal nobody can see is a keystroke
 *     that vanished.
 *   - a NUDGE, which is the opposite: the write landed, and the rollup noticed
 *     something a person usually wants noticed (the last task under a parent
 *     going done, a branch ticked over unfinished ones). Advice, never a
 *     reason anything failed — so it is toned like a note rather than an
 *     alarm, and the next keystroke takes it away.
 *
 * BOTH GO THROUGH {@link SaidLine} — the last two of the client's said lines
 * to do so, because joining changed what a screen reader is told rather than
 * only what the markup says. The two moods here ARE the component's two moods,
 * so the refusal is unchanged for a reader: it was already `role="alert"`,
 * which carries `aria-live="assertive"` whether or not the attribute is
 * written down.
 *
 * THE NUDGE IS THE RULING. It carried no `role` and no `aria-live` at all, so
 * a remark the ops layer makes about a write that LANDED — the last task under
 * a parent going done — reached only the reader who could see it. It is
 * announced now, because it is feedback rather than decoration and the person
 * who pressed the key is exactly who it is for; and POLITELY rather than
 * assertively, because it rides back on something that did happen and
 * interrupting a sentence somebody is in the middle of, to say a parent could
 * now be ticked, is worse than the advice is worth.
 */
export function DraftSaid(props: { readonly draft: Draft }) {
  return (
    <>
      <Show when={props.draft.refused}>
        {(failure) => (
          <SaidLine
            said={{ tone: "alarm", text: failure().message, kind: failure()._tag }}
            class={UNDER_EDITOR}
            testid={TESTID.editRefusal}
          />
        )}
      </Show>
      <Show when={props.draft.nudge}>
        {(nudge) => (
          <SaidLine
            said={{ tone: "aside", text: nudge() }}
            class={UNDER_EDITOR}
            testid={TESTID.editNudge}
          />
        )}
      </Show>
    </>
  )
}

/**
 * The key handler a row's editor wants: read the key against the map, and let
 * the field have anything the map does not claim.
 *
 * Here rather than in each component because "which keys are the editor's" is
 * one question with one answer (../keys.ts) and two copies of the
 * `preventDefault` would be two chances to leave `Tab` moving focus out of the
 * outline.
 *
 * It is also the ONE place the caret is read off the DOM, and that is the whole
 * reason {@link Caret} is a value: two of the keys mean different things
 * depending on where in the line they were pressed (`Enter` splits mid-text,
 * `Backspace` merges at offset zero), and everything on either side of this
 * function — the matcher above it, the editor below it — is testable without a
 * browser because neither of them touches an element.
 */
export const keyHandler = (
  field: EditField,
  press: (action: EditAction, at?: Caret) => void,
) =>
(event: KeyboardEvent, lines?: CaretLines): void => {
  // Not in a NOTE, where the matcher answers before it would ever look
  // (../keys.ts: a note is prose, and the keys that edit a row are the row's).
  // Reading it anyway would materialise the whole textarea's value per
  // keystroke to take its length — a prose block, on the one field that can be
  // long. And the LINE only for the two keys whose meaning depends on it
  // (`asksLine`): it is laid-out text, and asking forces a layout, which a
  // character typed must not pay for.
  const at = field === "line" ? caretOf(event.currentTarget, asksLine(event) ? lines : undefined) : undefined
  const action = editKey(event, field, at)
  if (action === null) return
  event.preventDefault()
  // Stop it there: the palette listens on the window, and an outline key that
  // also reached a global handler would be one keystroke doing two things.
  event.stopPropagation()
  press(action, at)
}

/** The selection in the field a key was pressed in, or `undefined` for
 *  anything that is not one — which is not a case a row's editor reaches, and
 *  is answered rather than asserted because a handler that threw would take a
 *  keystroke down with it.
 *
 *  With `lines` — handed over by the title's editor, and only for a key that
 *  asks — it also says whether the caret is on the title's FIRST and LAST
 *  visual line (`Caret`'s `firstLine` / `lastLine`), which is what decides
 *  whether a bare ↑/↓ walks the title's own lines or leaves the row. */
const caretOf = (target: EventTarget | null, lines: CaretLines | undefined): Caret | undefined => {
  if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) {
    return undefined
  }
  const { selectionStart, selectionEnd, value } = target
  if (selectionStart === null || selectionEnd === null) return undefined
  const at: Caret = { start: selectionStart, end: selectionEnd, text: value }
  return lines === undefined ? at : { ...at, ...lines(selectionStart, selectionEnd) }
}

/** Whether a selection from `start` to `end` begins on a title's first visual
 *  line and ends on its last. A field says where its caret is as an offset,
 *  and only laid-out text says which line that offset is on — so the answer is
 *  read against the title editor's SIZER, which holds the same text wrapped at
 *  the same words. */
export type CaretLines = (start: number, end: number) => {
  readonly firstLine: boolean
  readonly lastLine: boolean
}

/** {@link CaretLines} against `sizer`; both `true` when there is no laid-out
 *  text to ask, which is a field of one line. */
const linesOfCaret = (
  sizer: HTMLElement,
  field: HTMLTextAreaElement,
  start: number,
  end: number,
): { readonly firstLine: boolean; readonly lastLine: boolean } => {
  const text = document.createTreeWalker(sizer, NodeFilter.SHOW_TEXT).nextNode()
  if (!(text instanceof Text) || text.length === 0) return { firstLine: true, lastLine: true }
  const whole = document.createRange()
  whole.selectNodeContents(text)
  const lines = whole.getClientRects()
  if (lines.length === 0) return { firstLine: true, lastLine: true }
  const half = (Number.parseFloat(getComputedStyle(field).lineHeight) || lines[0]!.height) / 2
  // The line of the CHARACTER AFTER the caret, not of the caret itself: an
  // offset where a line wraps is both the end of one line and the start of
  // the next, and a field's caret stands at the start of the next — which is
  // where the character after it is drawn. At the very end, the last one.
  const at = (offset: number): DOMRect => {
    const from = Math.min(offset, text.length - 1)
    const glyph = document.createRange()
    glyph.setStart(text, from)
    glyph.setEnd(text, from + 1)
    return glyph.getBoundingClientRect()
  }
  return {
    firstLine: at(start).top < lines[0]!.top + half,
    lastLine: at(end).bottom > lines[lines.length - 1]!.bottom - half,
  }
}

/** A title on one line: each line break a space, the way a text `<input>`'s
 *  own insertion turns one (Chromium's and Firefox's single-line paste). */
const oneLine = (text: string): string => text.replace(/\r\n|[\r\n]/g, " ")

/** The input kinds that write at the caret, which the title's door above
 *  turns to one line before they land. */
const AT_THE_CARET: Readonly<Record<string, true>> = {
  insertText: true,
  insertFromPaste: true,
  insertReplacementText: true,
}

/**
 * Take the caret when the editor opens, and take it BACK whenever the editor
 * says to.
 *
 * The second half is not belt and braces. A structural key redraws the row it
 * was pressed in — an indent gives it a new place and a whole new branch, a
 * reorder moves its element among its siblings — and moving or replacing a
 * focused element in the document takes the focus off it. So a person who
 * presses `Tab` and then types would be typing into the page. The editor
 * requests its registered field to take focus after an operation. The
 * registration leaves with the field, and a hidden page declines the request.
 *
 * WHERE the caret lands differs between the two halves, and that is what
 * `opening` is for: a fresh editor without an offset puts it at the end of
 * the text, which is the filler and a note; a click names the offset it
 * landed on (`./point.ts`) and a split, a merge or an indent name theirs;
 * a caret being taken BACK goes where it already was, so `Tab` in the
 * middle of a word does not throw the reader to the end of the line.
 *
 * `wanted` is the third answer, and three keys give one: a split and a merge,
 * whose point is that the caret stays where the sentence was cut or joined, and
 * an indent, whose point is that it does not move at all — an indent redraws
 * the row at a new `Row.key`, so this component is not moved but REPLACED,
 * and `opening` is true in a box the reader never left. None of the three is
 * the end of the text, nor where the caret was in the editor that has just gone
 * away. It is read from the DRAFT rather than remembered here, because the
 * draft is what survives the row being redrawn ({@link ./draft.ts}'s `caret`).
 */
const takeCaret = (
  element: () => HTMLInputElement | HTMLTextAreaElement,
  /** Named rather than positional, because the two callers want different ONES
   *  of them and a positional `undefined` in the middle is a call site that
   *  reads as a mistake. */
  said: {
    /** Parked inputs name themselves, independently of the draft being saved. */
    readonly slot?: Slot
    /** Where the caret goes when the editor OPENS, when the draft says. */
    readonly at?: () => number | undefined
    /** Anything else the caret arriving implies: the note's box growing to fit
     *  what is in it, and the title's own reading of WHERE the caret now is —
     *  this function moved it, so anything tracking it has to be told rather
     *  than left waiting for an event that will not come. */
    readonly then?: () => void
    /** Whether this editor is the caret. A parked empty draft is a field
     *  so it can be clicked; it must not take the caret when another one
     *  bumps. Absent is live. */
    readonly armed?: () => boolean
    /** Put a line, and its caret, in the box through the box's own write
     *  path — what text typed at the caret by something that is not a key
     *  ends in (`./editing.tsx`'s `typeAtCaret`). */
    readonly type?: (next: Written) => void
  } = {},
): void => {
  const shown = useShown()
  // A keyed ghost can receive a fresh value without changing who owns focus.
  const armed = createMemo(() => said.armed?.() !== false)
  const editor = useEditor()
  let opening = true
  // THE DRAFT AS IT STANDS, which is what this box opened over: the handler
  // that opened it wrote the draft in the same turn, so the signal still
  // reads the frame before — and read here, in a body, it could never update
  // either. `./editing.tsx` keeps the plain record for exactly this question.
  const draft = editor.standing()
  const slot = said.slot ?? (draft === null ? undefined : slotOf(draft))
  // A LANDED LINE'S EDITOR IS A NEW BOX AT AN OLD ADDRESS. The ghost a person
  // was typing in is unmounting and this is the row it wrote, drawn for the
  // first time — so the caret has only the address the draft was typed at to
  // travel on, and it is what the record of where the caret was is keyed by
  // (`./draft.ts`'s `Editing.was`).
  const was = draft !== null && draft.kind === "row" ? draft.was : undefined
  // Only a new editor instance consumes a retained range. Ordinary caret
  // bumps and structural row redraws keep their existing placement rules.
  const retained = editor.takeRange(slot) ?? (was === undefined ? undefined : editor.takeForwarded(was))
  const remember = () => {
    if (!armed() || slot === undefined) return
    const field = element()
    editor.rememberRange({ slot, start: field.selectionStart ?? 0,
      end: field.selectionEnd ?? 0, direction: field.selectionDirection ?? "none" })
  }
  onSettled(() => {
    const field = element()
    // `select` covers explicit ranges, but typing and ordinary arrow movement
    // also change the caret that a rebuilt field must restore.
    field.addEventListener("select", remember)
    field.addEventListener("input", remember)
    const selectionChanged = () => {
      if (document.activeElement === field) remember()
    }
    document.addEventListener("selectionchange", selectionChanged)
    return () => {
      field.removeEventListener("select", remember)
      field.removeEventListener("input", remember)
      document.removeEventListener("selectionchange", selectionChanged)
    }
  })
  /** Where this box OPENS its caret, decided once: the range a rebuild of the
   *  same draft handed over, else the place the draft names, else the end.
   *  Whichever asks first gets it — the caret being taken, or text typed into
   *  the box before that — and applies it; every later ask is `undefined`,
   *  and the caret stays where it is. */
  const opened = (field: HTMLInputElement | HTMLTextAreaElement) => {
    if (!opening) return undefined
    opening = false
    const at = said.at?.() ?? field.value.length
    return { start: retained?.start ?? at, end: retained?.end ?? at, direction: retained?.direction }
  }
  const takeCaret = () => {
    if (!shown()) return
    const pending = editor.resuming()
    if (pending !== null) {
      if (slot?.field !== "new" || slot.row !== pending) return
    } else if (!armed()) return
    const field = element()
    const range = opened(field) ?? { start: field.selectionStart ?? field.value.length,
      end: field.selectionEnd ?? field.value.length, direction: field.selectionDirection ?? "none" }
    // FOCUS FIRST, then the selection: the box's record of its range is kept
    // from DOM events it counts only while it is the active element.
    field.focus()
    field.setSelectionRange(range.start, range.end, range.direction)
    // ...and the start of the row it is in, sideways, which the focus's own
    // scroll leaves out of sight in a branch scrolled past it (`../reach.ts`).
    bringStartIntoView(field)
    said.then?.()
  }
  onCleanup(editor.onCaret(takeCaret))
  // TEXT TYPED AT THE CARET BY SOMETHING THAT IS NOT A KEY reaches this box
  // through the editor, for as long as the box is drawn. A box written to
  // before it has taken the caret opens it first (`opened`), so the words follow
  // that place rather than land before it — and the caret it then takes is
  // the one after them.
  const type = said.type
  if (type !== undefined && slot !== undefined) {
    onSettled(() => editor.onTyping(slot, (text) => {
      const field = element()
      const range = opened(field)
      if (range !== undefined) field.setSelectionRange(range.start, range.end, range.direction)
      const start = field.selectionStart ?? field.value.length
      const end = field.selectionEnd ?? start
      const insert = typeof text === "string" ? text : text(field.value.slice(0, start))
      if (insert !== "") type(written(field.value, { from: start }, insert, end))
    }))
  }
  createEffect(
    () => [editor.resuming(), armed(), shown()] as const,
    () => {
      // Keyed rows may move after effects in this update. Focus the final DOM.
      let current = true
      queueMicrotask(() => { if (current) takeCaret() })
      return () => { current = false }
    },
  )
}

/**
 * A textarea that is as tall as what is in it.
 *
 * Measuring costs a synchronous layout — `height: auto` invalidates, reading
 * `scrollHeight` forces the recompute — and that is per keystroke in an open
 * NOTE. It is paid rather than optimised away: a guard comparing the height
 * after setting `auto` never skips anything (the value it compares against is
 * `auto`), which is what the last attempt did, and the honest alternatives are
 * to remember the last height across calls or to let CSS do it
 * (`field-sizing: content`, not yet everywhere olai runs). One note at a time
 * is open, so the cost is bounded by that.
 */
const grow = (element: HTMLTextAreaElement): void => {
  element.style.height = "auto"
  element.style.height = `${element.scrollHeight}px`
}

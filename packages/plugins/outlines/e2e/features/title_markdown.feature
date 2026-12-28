@share-scratch
@scratch:good
Feature: Inline markdown in titles
  Racket rendered titles as INLINE-ONLY markdown — bold, links, code, and no
  block elements. Olai uses the same sanitised pipeline a note and a document
  go through, forced down to phrasing content so a heading or a fence cannot
  break a tree row's layout. Tags stay a separate view-time split.

  These edit the served directory, so they are `@scratch:`. They share one
  copy per worker (`@share-scratch`); the corpus is restored between scenarios.

  Background:
    Given I open the outline "house.olai"
    # The row whose title the markdown claims are about is `demo` — finished
    # — and the rendering is no good asserted of a row the pick has away.
    And I show the done nodes

  Scenario: A title renders inline markdown
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"**take out** the old `counters`","done":"2026-08-03"}
      {"id":"order","parent":"kitchen","ord":"a1","title":"order the new cabinets","doing":"2026-08-05","date":"2026-08-10"}
      {"id":"install","parent":"kitchen","ord":"a2","title":"install the cabinets","after":["order"]}
      {"id":"handles","parent":"install","ord":"a0","title":"choose the handles"}
      """
    Then the title of "demo" renders bold text "take out"
    And the title of "demo" renders code "counters"
    And the title of "demo" does not show its markdown source
    And the node "demo" has the title "take out the old counters"
    And the title of "kitchen" styles the tag "home"
    And there should be no page errors

  Scenario: A title with block markdown stays phrasing
    # A heading, a list or a fence in a title must not produce block elements
    # that break the row's layout. Words stay; boxes do not.
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"# not a heading"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"- nor a list item"}
      {"id":"order","parent":"kitchen","ord":"a1","title":"just plain"}
      """
    Then the title of "kitchen" does not render as markdown blocks
    And the title of "demo" does not render as markdown blocks
    And the node "kitchen" has the title "not a heading"
    And the node "demo" has the title "nor a list item"
    And there should be no page errors

  Scenario: A title nests one emphasis inside the other, and a filter lights inside it
    # `plain-estimate-nested-emphasis`. The renderer never had this bug — the
    # CHECK above it did: a title is drawn as its own escaped source when the
    # pipeline lost words the source still accounts for, and "accounts for"
    # was measured with regexes that could not read `**b *c* d**`. A perfect
    # rendering was thrown away, marks and all, and the escaped source lights
    # nothing — so a row the filter had selected drew no reason for being in
    # front of anybody. Both halves are here, on one page.
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"a **b *c* d** e"}
      {"id":"order","parent":"kitchen","ord":"a1","title":"plan the **kitchen *remodel* budget** carefully"}
      """
    Then the title of "demo" renders bold text "b c d"
    And the title of "demo" renders italic text "c"
    And the title of "demo" does not show its markdown source
    And the node "demo" has the title "a b c d e"
    When I filter the page by "remodel"
    Then the node "order" is a match
    And the node "order" lights "remodel"
    And there should be no page errors

  Scenario: A filter lights its word inside a code span and inside a link
    # The dark corner of `filter_in_place.feature`'s "every row says why it is
    # drawn": these rows were already SELECTED — the matcher reads a title as
    # the text somebody typed, backticks and brackets and all — and they drew
    # nothing lit, because the highlight rode the walk that deliberately does
    # not re-read code or a link for `#tags` and turned back at the same door.
    # The tag rule is a rule about tags; the highlight goes everywhere.
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"run `just check` before pushing"}
      {"id":"order","parent":"kitchen","ord":"a1","title":"see the [cabinet spec](https://example.com/spec#home) first"}
      """
    # 1. INSIDE THE CODE SPAN — and inside it, not merely somewhere in the row.
    When I filter the page by "check"
    Then the node "demo" is a match
    And the node "demo" lights "check"
    And the node "demo" lights "check" inside its code span
    # 2. INSIDE THE LINK'S TEXT, which stays a link: a highlight is drawn in
    #    text and never in an attribute.
    When I filter the page by "spec"
    Then the node "order" is a match
    And the node "order" lights "spec"
    And the node "order" lights "spec" inside its link
    And the title of "order" links to "https://example.com/spec#home"
    # 3. AND THE PROTECTION THE WALK WAS TURNING BACK FOR IS UNTOUCHED: the
    #    `#home` in that URL fragment is not a tag, the `#home` in the row above
    #    it is — one page, both readings, which is the whole point of the rule
    #    being about tags rather than about where the walk may go.
    And the title of "order" styles no tags
    And the title of "kitchen" styles the tag "home"
    And there should be no page errors

  Scenario: A filter lights a phrase that spans an autolink
    # Matching-faithful: "see https" is a substring of the SOURCE, so the row
    # is selected on the title. HAST still splits the URL into its own text
    # node; both pieces of the phrase must light. The extra space in the
    # asserted string is join(" ") plus a piece that already starts with one.
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"see https://example.com first"}
      """
    When I filter the page by "\"see https\""
    Then the node "demo" is a match
    And the node "demo" lights "see  https"
    And there should be no page errors

  Scenario: A filter lights a phrase that spans code and bold
    # Matching is the SOURCE: a quoted "check before" is not in
    # `run \`just check\` before pushing` (a backtick sits between the words),
    # so the phrase is also in desc so the row is in front of you. The
    # highlight is the visible title. The unit test is the renderer pin;
    # this scenario is the page.
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"run `just check` before pushing","desc":"check before"}
      {"id":"bold","parent":"kitchen","ord":"a1","title":"check **before** pushing","desc":"check before"}
      """
    When I filter the page by "\"check before\""
    Then the node "demo" is a match
    And the node "demo" lights "check  before"
    And the node "demo" lights "check" inside its code span
    And the node "bold" is a match
    And the node "bold" lights "check  before"
    And there should be no page errors

  Scenario: A search row lights a phrase across rendered pieces
    # The palette draws the same renderTitle a tree row does (links: false,
    # because the row is a button). Do not locate by visible label: CODE's
    # rendered text contains the bold title. data-id is hit-#demo / hit-#bold.
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"run `just check` before pushing","desc":"check before"}
      {"id":"bold","parent":"kitchen","ord":"a1","title":"check **before** pushing","desc":"check before"}
      """
    When I press the palette shortcut
    And I type "\"check before\"" into the palette
    Then the palette item for node "demo" lights "check  before"
    And the palette item for node "demo" is a button with no nested link
    And the palette item for node "bold" lights "check  before"
    And there should be no page errors

  # ── a long title wraps, and folds at two lines ───────────────────────
  #
  # A row's title used to ellipsize: a row was one line, and whatever did not
  # fit was a hover away. The human reversed that on sight of a list of long
  # quotations cut to half a sentence each — a title runs onto a second line,
  # and the bullet stays beside its FIRST line. A title is a row's NAME, so
  # from the third line on it is FOLDED behind the row's ¶ (human ruling,
  # `long-outline-row-titles`): one press shows it whole, and the ¶, a click
  # away or Escape folds it again. `order` carries a date, so the line has a
  # fact beside the words too, and no note, so its ¶ opens only the title.
  Scenario: A long title shows two lines, and its ¶ shows the rest
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid","doing":"2026-08-05","date":"2026-08-10"}
      {"id":"install","parent":"kitchen","ord":"a1","title":"install the cabinets","after":["order"]}
      """
    Then the title of "order" shows two lines and says it is folded
    And the pilcrow of "order" says "Show whole title"
    And the bullet of "order" sits beside the first line of its title
    And the title of "install" is one line
    And the node "install" shows no pilcrow
    And the bullet of "install" sits beside the first line of its title
    When I open the note of "order"
    Then the title of "order" is shown whole
    And the pilcrow of "order" says "Fold title"
    When I fold the note of "order"
    Then the title of "order" shows two lines and says it is folded
    When I open the note of "order"
    And I click away from the note of "order"
    Then the title of "order" shows two lines and says it is folded
    When I open the note of "order"
    And I press "Escape"
    Then the row "order" is folded
    And the title of "order" shows two lines and says it is folded
    And the node "order" has the title "order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid"
    And there should be no page errors

  # A phone draws the hover-only facts all the time, and beside the words they
  # left a title a word or nothing at all. Below md they wrap under the title,
  # so the words keep the width of the line — and the ¶ does not: it is one
  # unit with the title, at the end of its first line.
  @phone
  Scenario: A phone folds a long title at two lines, with its ¶ on the first
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice and checking the corner by the window for square","doing":"2026-08-05","date":"2026-08-10"}
      """
    Then the title of "order" shows two lines and says it is folded
    And the title of "order" takes most of the width of its row
    And the bullet of "order" sits beside the first line of its title
    And the pilcrow of "order" sits on the first line of its title
    When I tap the pilcrow of "order"
    Then the title of "order" is shown whole
    When I tap away from the open row
    Then the title of "order" shows two lines and says it is folded
    And there should be no page errors

  # Whole wherever the reader has asked for the row: the `Open` density opens
  # every row, and a filter that lands on words past the second line shows
  # them lit rather than behind a fold.
  Scenario: The Open density shows a long title whole
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid"}
      """
    And I read the outline with Notes on "open"
    Then the title of "order" is shown whole
    And there should be no page errors

  Scenario: A filter that finds a word past the second line shows the title whole, lit
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid"}
      {"id":"install","parent":"kitchen","ord":"a1","title":"install the cabinets"}
      """
    Then the title of "order" shows two lines and says it is folded
    When I filter the page by "deposit"
    Then the title of "order" is shown whole
    And the node "order" lights "deposit"
    And there should be no page errors

  # A MIRROR is its own row: opening one placement leaves the other folded.
  Scenario: A mirror row folds and opens on its own
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid"}
      {"id":"shelf","ord":"a1","title":"this week"}
      {"id":"order-here","parent":"shelf","ord":"a0","mirror":"order"}
      """
    Then the title of "order" shows two lines and says it is folded
    And the title of "order-here" shows two lines and says it is folded
    When I open the note of "order"
    Then the title of "order" is shown whole
    And the title of "order-here" shows two lines and says it is folded
    And there should be no page errors

  # The fold follows the WORDS: a title that an edit grows past two lines gains
  # its ¶, and one an edit shrinks back loses it.
  Scenario: A title that grows past two lines gains its ¶, and one that shrinks loses it
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets"}
      """
    Then the title of "order" is one line
    And the node "order" shows no pilcrow
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid"}
      """
    Then the title of "order" shows two lines and says it is folded
    And the node "order" shows a pilcrow
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets"}
      """
    Then the title of "order" is one line
    And the node "order" shows no pilcrow
    And there should be no page errors

  # ...and the same by TYPING, the way a person grows or cuts a title: left
  # past two lines it is folded with its ¶, and cut short again it loses it.
  Scenario: A title typed past two lines is folded when left, and one typed short loses its ¶
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets"}
      """
    Then the title of "order" is one line
    And the node "order" shows no pilcrow
    When I click the title of "order"
    And I select all and type "order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid"
    And I click away from the editor
    Then the title of "order" shows two lines and says it is folded
    And the node "order" shows a pilcrow
    When I click the title of "order"
    And I select all and type "order the new cabinets"
    And I click away from the editor
    Then the title of "order" is one line
    And the node "order" shows no pilcrow
    And there should be no page errors

  # A title is DRAWN TWICE on a fresh load: its source first, then its
  # markdown, once the pipeline lands (held here, so both drawings are seen).
  # A link with a long address is four lines of source and two of drawing, and
  # a box clamped at two lines is the same box both times — the fold is read
  # again on what is drawn, so no ¶ is left that opens nothing.
  Scenario: A title whose long link address is drawn as two lines shows no ¶ on a fresh load
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"[Ask the fitter which hinges the carcasses take and whether the corner unit needs the soft-close kit, then write both answers on his drawing](https://example.org/fitters/kitchen-remodel/2026/hinges-and-corner-units/soft-close-kits/the-drawing-left-on-the-counter/last-tuesday/before-the-deposit/is-paid-in-full/and-signed-off-by-everyone-in-the-house/including-the-neighbour-who-lent-the-ladder)"}
      """
    And the markdown pipeline is held up
    And I reload the page
    Then the title of "order" is waiting illegibly
    And the title of "order" shows two lines and says it is folded
    When the markdown pipeline arrives
    Then the title of "order" is not waiting
    And the title of "order" is two lines, whole
    And the node "order" shows no pilcrow
    And there should be no page errors

  # A FOLDED TITLE KEEPS ITS LINKS, so Tab can reach one on a hidden line. The
  # title is whole while the focus is inside it — a clamped box would scroll to
  # show the link and slide its first line away — and folds again once the
  # focus moves on.
  Scenario: Tab to a link past a folded title's second line shows the title whole
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and reading [the fitter's notes](https://example.org/fitter) before the deposit is paid"}
      """
    Then the title of "order" shows two lines and says it is folded
    When I press Tab until the link "the fitter's notes" in the title of "order" has the focus
    Then the title of "order" is shown whole
    When I press "Tab"
    Then the title of "order" shows two lines and says it is folded
    And there should be no page errors

  # The same row on a DAY: a day page draws a long title folded too, and its ¶
  # opens it whole.
  Scenario: A long title on a day page folds, and its ¶ shows the rest
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid","date":"2026-08-10"}
      """
    Then the node "order" is shown
    When I open the day "2026-08-10"
    Then the title of "order" shows two lines and says it is folded
    And the pilcrow of "order" says "Show whole title"
    When I open the note of "order"
    Then the title of "order" is shown whole
    And there should be no page errors

  # A row's OWN PAGE sets its name in display type, so it folds at three lines
  # rather than two, with the same ¶ on the name's first line.
  Scenario: A page's long name folds at three lines, and its ¶ shows the rest
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"order","parent":"kitchen","ord":"a0","title":"order the new cabinets, after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, asking the supplier which hinges the carcasses take, writing all of it down in one place so nobody has to ask again, and then checking it against the drawing the fitter left on the counter last Tuesday before the deposit is paid"}
      """
    Then the node "order" is shown
    When I open the node "order"
    Then the page's name shows three lines and says it is folded
    When I press the pilcrow beside the page's name
    Then the page's name is shown whole
    When I press the pilcrow beside the page's name
    Then the page's name shows three lines and says it is folded
    And there should be no page errors

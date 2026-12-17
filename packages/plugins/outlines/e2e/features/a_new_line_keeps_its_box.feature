@share-scratch
@scratch:good
Feature: A new line keeps its box while its save lands
  Type a new line in a ghost and pause: the idle commit fires, and the write's
  reply names the row it made. The frame that DRAWS that row is a subscription
  away, and this whole feature is about the gap between the two.

  It used to be a hole. The editor was drawn from the draft's own kind — a
  pending was a ghost, and the row the write answered with had a `place` of
  `null` until its frame arrived, so for a round trip there was no editor at
  all: the line vanished, the ring jumped to the row above, a fresh input
  retook the caret, and anything typed in between went to the document body.

  The seat is the fix. A line that has landed is drawn where its ghost was —
  the same `<input>`, the same words, the same caret (`edit/draft.ts`'s
  `ghostOf`, on the placing `commit` recorded) — so what a person sees when the
  frame finally arrives is the `•••` beside them going live.

  Scenario: The line is an editor from the first keystroke to the row it becomes
    # NO BACKGROUND, and the hold is why: the socket interceptor has to be in
    # place BEFORE the page opens its subscription (`./undo_delayed_page.feature`
    # is the same shape for the same reason).
    #
    # The frame that draws the new row is HELD OPEN, so the gap is as long as
    # this scenario needs it to be rather than as fast as a server on this
    # machine answers. What the watch is about is the whole of that gap, and a
    # hold is the only way to be sure it saw one.
    Given outline page revisions can be held after their writes reply
    And I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Enter"
    And I hold the next outline page revision
    And I watch the line being typed
    And I type "measure twice"
    And "house.olai" holds a node titled "measure twice"
    Then the line being typed never stopped being an editor
    When I release the held outline page revision
    Then the line being typed has become the row holding "measure twice"
    And there should be no page errors

  Scenario: A page's first line keeps its box too
    # `StartLine` draws the same ghost somewhere else — on a page whose tree is
    # empty, outside every `<li>` — and reads the same live line, so it needs
    # the same claim. The hold is what makes the gap in the middle of it long
    # enough to be asked about.
    Given outline page revisions can be held after their writes reply
    And I open the outline "house.olai"
    And I rewrite "empty.olai" as:
      """
      """
    And I open the empty outline "empty.olai"
    When I start the first line
    And I hold the next outline page revision
    And I watch the line being typed
    And I type "the first thing"
    And "empty.olai" holds a node titled "the first thing"
    Then the line being typed never stopped being an editor
    When I release the held outline page revision
    Then the line being typed has become the row holding "the first thing"
    And there should be no page errors

  Scenario: A line being typed takes the ring with it, and nothing else wears it
    # The ring says "this is the row" (`browser/focus.ts`, one signal for the
    # whole app, and `data-focused` is how a scenario reads it). A ghost is
    # drawn inside the `<li>` of the row it will follow, so its input used to
    # hand that row the claim on the caret's behalf: the row ABOVE wore the ring
    # while the line below was what was being typed, and it lost the ring the
    # moment the new row landed — which is the change this feature is about.
    Given outline page revisions can be held after their writes reply
    And I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Enter"
    And I hold the next outline page revision
    And I type "measure twice"
    And "house.olai" holds a node titled "measure twice"
    Then no row is pointed at
    When I release the held outline page revision
    Then the line being typed has become the row holding "measure twice"
    # ...and the ring arrives WITH the row, on the same pixels the ghost's own
    # chrome already stood on: the landing is the moment nothing may move.
    And the row being typed is the one pointed at
    And there should be no page errors

  Scenario: The bullet and the caret do not move when the line lands
    # Measured off the recording: the title stayed put, the bullet dropped six
    # pixels and the caret changed height — the blank was `items-center` where a
    # row is `items-baseline`. Two lines, one layout (`touch.ts`'s `ROW_LINE`):
    # the boxes are written down in the blank and asked for again on the row.
    Given I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Enter"
    And I write down the boxes of the line being typed
    And I type "measure twice"
    And "house.olai" holds a node titled "measure twice"
    And the line being typed has become the row holding "measure twice"
    Then the row it became stands in the same boxes
    And there should be no page errors

  Scenario: The gutter's ••• stays hidden while its title is typed
    # The report: type a new line, and when it lands the row grows a `•••` with
    # the pointer nowhere near it. It is HOVER-only, and a caret in an editor
    # is not a hand on the row — `group-focus-within/row` said it was, and the
    # editor fires it for as long as anybody is typing. The plugin's offer
    # beside it now follows the active row on every width
    # (`the_caret_rows_actions.feature`), so only the gutter control waits.
    Given I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Enter"
    And I type "measure twice"
    And "house.olai" holds a node titled "measure twice"
    And the line being typed has become the row holding "measure twice"
    And the pointer is off every row
    Then the row being typed hides its gutter menu
    When I hover the row being typed
    Then the row being typed shows its gutter menu
    And there should be no page errors

  Scenario: The caret a person left mid-word survives the save landing
    # The reply and the frame swap the BOX under the caret. The offset is the
    # one thing about it that is in neither the draft nor the row — it is in
    # the memory the editor records, keyed by the address the line was typed at
    # — so a box that opens at the end of the text instead is a person thrown to
    # the end of their own sentence.
    Given I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Enter"
    And I type "measure twice"
    And I put the caret after "measure"
    And "house.olai" holds a node titled "measure twice"
    Then the line being typed has become the row holding "measure twice"
    When I type "-"
    Then "house.olai" holds a node titled "measure- twice"
    And there should be no page errors

  Scenario: A blank does not put the ring on the row it will follow
    # A blank is drawn INSIDE the `<li>` of the row it follows, so its input
    # used to claim that row: the accent ring moved to the line above and the
    # row whose caret is really elsewhere lost it.
    Given I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Enter"
    And I press "Enter"
    And I press "Escape"
    When I click the title of "knobs"
    And I click away from the editor
    When I click the first new row
    Then the row "handles" is not pointed at
    And a new row is being typed
    And there should be no page errors

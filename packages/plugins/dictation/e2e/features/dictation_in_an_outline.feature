@share-scratch
@scratch:good
Feature: Dictating into an outline row
  While a row of an outline is open for typing, a microphone sits at the
  bottom-right corner of the page. Each phrase the browser settles is typed at
  the caret of that row, through the row's own typing, so it is saved, and
  taken back by undo, like anything typed. `Enter` moves on to the next row
  and listening carries on there; leaving the rows ends it.

  The browser's recogniser is a scripted stand-in (`../steps/dictation_steps.ts`).

  Background:
    Given the browser recognises speech on this computer

  Scenario: The microphone shows while a row is open, and a phrase lands at its caret
    Given I open the outline "house.olai"
    And I mark the page
    Then there is no microphone on the page
    When I click the title of "knobs"
    Then there is a microphone on the page
    When I put the caret after "pick"
    And I click the microphone on the page
    Then the microphone on the page is pressed
    And the line beside the microphone on the page reads "Listening…"
    And the row being typed has the focus
    And the recogniser was asked to listen on this computer, in the browser's language
    When the recogniser hears "out"
    Then the line beside the microphone on the page reads "out"
    And the row being typed holds "pick the knobs"
    When the recogniser settles on "out"
    Then the row being typed holds "pick out the knobs"
    And "house.olai" holds a node titled "pick out the knobs"
    And the page has not reloaded
    And there should be no page errors

  Scenario: A phrase replaces the words selected in a title, as typing would
    Given I open the outline "house.olai"
    And I mark the page
    When I click the title of "knobs"
    And I select "the" in the line
    And I click the microphone on the page
    And the recogniser settles on "brass"
    Then the row being typed holds "pick brass knobs"
    And "house.olai" holds a node titled "pick brass knobs"
    And there should be no page errors

  # A LONG TITLE WRAPS while it is typed, and a phrase lands at a caret past
  # its first line exactly as at one on it: among the same words, on the same
  # line, and the title still one line of text wrapped over several.
  Scenario: A phrase lands at a caret past a long title's first line, and the title keeps its lines
    Given I open the outline "house.olai"
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"quotes","parent":"kitchen","ord":"a0","title":"Compare the three countertop quotes from the showroom on the ring road, the online supplier and the salvage yard, then pick one before the fitter comes on the fourteenth, keeping the total under the budget agreed in March, writing down why the other two lost so nobody reopens it in the autumn, and paying the deposit only once the template is cut and checked against the drawing the fitter left"}
      """
    Then the node "quotes" is shown
    When I mark the page
    And I open the note of "quotes"
    And I click the word "deposit" in the title of "quotes"
    Then the word clicked was drawn on line 3 or below
    # After "the", where a phrase is typed with its own space before it.
    When I press "ArrowLeft"
    And I click the microphone on the page
    And the recogniser settles on "whole"
    Then the row being typed holds "Compare the three countertop quotes from the showroom on the ring road, the online supplier and the salvage yard, then pick one before the fitter comes on the fourteenth, keeping the total under the budget agreed in March, writing down why the other two lost so nobody reopens it in the autumn, and paying the whole deposit only once the template is cut and checked against the drawing the fitter left"
    And the caret is after "paying the whole" in the title being typed
    And the caret is past the first line of the title being typed
    And the title being typed still wraps, with no line break in it
    And "house.olai" holds a node titled "Compare the three countertop quotes from the showroom on the ring road, the online supplier and the salvage yard, then pick one before the fitter comes on the fourteenth, keeping the total under the budget agreed in March, writing down why the other two lost so nobody reopens it in the autumn, and paying the whole deposit only once the template is cut and checked against the drawing the fitter left"
    And there should be no page errors

  Scenario: A phrase lands in a note too
    Given I open the outline "house.olai"
    And I mark the page
    When I open the note of "order"
    And I click the note of "order"
    Then the note of "order" is being typed
    When I click the microphone on the page
    And the recogniser settles on "Twice."
    Then "house.olai" holds a node whose note ends "Measure the alcove before ordering. Twice."
    And the note of "order" is being typed
    And there should be no page errors

  Scenario: Enter carries listening on to the next row
    Given I open the outline "house.olai"
    And I mark the page
    When I click the title of "knobs"
    And I click the microphone on the page
    And the recogniser settles on "in brass"
    Then the row being typed holds "pick the knobs in brass"
    When I press "Enter"
    Then a new row is being typed
    And the microphone on the page is pressed
    When the recogniser settles on "polish the hinges"
    Then the row being typed holds "polish the hinges"
    And "house.olai" holds a node titled "pick the knobs in brass"
    And "house.olai" holds a node titled "polish the hinges"
    And the recogniser was started 1 time
    And there should be no page errors

  Scenario: A phrase settled while the last row's save is answered late lands in the new row
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    And I mark the page
    When I click the title of "knobs"
    And I click the microphone on the page
    And the recogniser settles on "now"
    Then the row being typed holds "pick the knobs now"
    When I hold incoming updates to the original browser tab
    And I press "Enter" without waiting
    Then "house.olai" holds a node titled "pick the knobs now"
    When the recogniser settles on "oil the hinges"
    Then the row being typed holds "pick the knobs now"
    When I release incoming updates to the original browser tab
    Then a new row is being typed
    And the row being typed holds "oil the hinges"
    And "house.olai" holds a node titled "oil the hinges"
    And "house.olai" holds exactly 1 node titled "pick the knobs now"
    And there should be no page errors

  Scenario: Escape ends listening and takes the microphone away
    Given I open the outline "house.olai"
    And I mark the page
    When I click the title of "knobs"
    And I click the microphone on the page
    Then the microphone on the page is pressed
    When I press "Escape"
    Then no row is being edited
    And there is no microphone on the page
    And the recogniser was aborted
    And the recogniser is not listening
    And there should be no page errors

  Scenario: Undo after leaving the row takes the dictated words back
    Given I open the outline "house.olai"
    And I show the done nodes
    And I mark the page
    When I click the title of "knobs"
    And I click the microphone on the page
    And the recogniser settles on "in brass"
    Then the row being typed holds "pick the knobs in brass"
    When I click away from the editor
    Then "house.olai" holds a node titled "pick the knobs in brass"
    And there is no microphone on the page
    And the recogniser was aborted
    And the recogniser is not listening
    When I press "ControlOrMeta+z"
    Then the node "knobs" has the title "pick the knobs"
    And the page has not reloaded
    And there should be no page errors

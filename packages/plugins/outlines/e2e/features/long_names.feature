@share-scratch
@scratch:good
Feature: A name of another row is one line
  A title is a row's name. Where a page names ANOTHER row — a crumb in the
  trail above a row's page, a `see` link, a link under "Referenced by", the
  heading of the move picker — a long title is one line cut with an ellipsis,
  and the link is the door to the whole of it. The trail still wraps between
  crumbs, each separator travels with the crumb it leads, and nothing makes the
  page scroll sideways.

  `@scratch:` because each scenario writes the outline it reads (invented
  rows); the corpus is restored between scenarios.

  Background:
    Given I open the outline "house.olai"
    When I rewrite "house.olai" as:
      """
      {"id":"phase2","ord":"a0","title":"Phase 2 — Rewire the ground floor: replace the consumer unit, run new circuits for the kitchen and the utility room, and get the certificate signed off before the plasterer starts on the hallway"}
      {"id":"labels","parent":"phase2","ord":"a0","title":"Label every breaker in the new consumer unit with the room and the sockets it feeds, photograph the finished board, and file the photo next to the certificate so the next person does not have to trace the cables again","see":["socket"]}
      {"id":"socket","parent":"labels","ord":"a0","title":"Ask whether the outside socket by the back door can share the garage circuit or needs its own breaker with an RCD, since the garden office will draw more than the lawnmower ever did"}
      """
    Then the node "socket" is shown

  Scenario: A long ancestor is one line in the trail
    When I open the node "socket"
    Then the crumb for "phase2" is one line, cut short
    And the crumb for "labels" is one line, cut short
    And every crumb stands on a line with its separator
    And the page is no wider than the screen
    And there should be no page errors

  @phone
  Scenario: On a phone a long ancestor is one line in the trail too
    When I open the node "socket"
    Then the crumb for "phase2" is one line, cut short
    And the crumb for "labels" is one line, cut short
    And every crumb stands on a line with its separator
    And the page is no wider than the screen
    And there should be no page errors

  Scenario: A see-link to a long title is one line
    When I open the node "labels"
    Then the see-link to "socket" is one line, cut short
    And the page is no wider than the screen

  Scenario: A row that refers to this one is named on one line
    When I open the node "socket"
    And I open the referenced-by section
    Then the referenced-by link to "labels" is one line, cut short
    And the page is no wider than the screen

  Scenario: The move picker names a long row on one line
    When I click the title of "socket"
    And I press "ControlOrMeta+Shift+m"
    Then the move picker is open on "socket"
    And the move picker's heading is one line, the row's title cut short

  @phone
  Scenario: On a phone the move picker names a long row on one line
    When I click the title of "socket"
    And I press "ControlOrMeta+Shift+m"
    Then the move picker is open on "socket"
    And the move picker's heading is one line, the row's title cut short
    And the page is no wider than the screen

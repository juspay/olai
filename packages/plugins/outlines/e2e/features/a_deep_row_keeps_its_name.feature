@share-scratch
@scratch:good
Feature: A deep row keeps its name
  A row's line lays itself out by its OWN width, not the window's. Fifteen
  levels down, a wide window has a narrower line than a phone, and while it was
  asked the window it kept the wide layout: every piece on the line refused to
  shrink except the title, and the title alone paid for each level of indent,
  down to a few letters. Now a line is ROOMY when the window is a desk's AND the
  line itself is at least 28rem wide; anything else is TIGHT, which is the
  phone's arrangement — the title has the whole line, a date drops under a long
  title, and "Start an agent" is drawn on the row you are in rather than held
  invisibly on every row (the ••• menu still has it).

  The outline is invented: a narrowboat refit, one branch twenty levels deep,
  and a second section of two shallow rows. `@scratch:` because each scenario
  writes it; the corpus is restored between scenarios.

  Background:
    Given I open the outline "house.olai"
    When I write the boat refit into "house.olai"
    Then the node "licence" is shown

  Scenario: On a desk a deep row gets its whole line, and a shallow one is as it was
    When the window is 1024 by 900
    Then the sidebar is open on desktop
    # The deep row: its line is narrower than the threshold, so it is tight.
    And the line of "threads" is narrower than 28rem
    And the title of "threads" shows two lines and says it is folded
    And the title of "threads" spans its line
    And each of the two lines of the title of "threads" holds words
    And the date of "threads" sits under its title
    When I hover the node "threads"
    Then the agent offer on "threads" is not drawn
    When I click the title of "threads"
    Then the agent offer on "threads" is seen
    # A shallow row on the same page, laid out exactly as before.
    And the line of "licence" is at least 28rem wide
    And the title of "licence" is one line
    And the date of "licence" sits beside its title
    And the agent offer on "licence" waits unseen in its place
    When I hover the node "licence"
    Then the agent offer on "licence" is seen
    And there should be no page errors

  Scenario: In a narrow column beside another, even a top-level row is a tight line
    When the window is 1024 by 900
    And I open the address "/s/house.olai/house.olai"
    Then the node "mooring" is shown in pane 1
    And the line of "mooring" in pane 1 is narrower than 28rem
    When I hover the node "mooring" in pane 1
    Then the agent offer on "mooring" in pane 1 is not drawn
    When I click the title of "mooring" in pane 1
    Then the agent offer on "mooring" in pane 1 is seen
    And there should be no page errors

  # A phone's window is tight at every width, as it always was: the same facts
  # `title_markdown.feature` and `on_a_phone.feature` hold a phone's rows to.
  @phone
  Scenario: On a phone the deep outline is laid out as a phone's always was
    Then the title of "cooling" shows two lines and says it is folded
    And the title of "cooling" takes most of the width of its row
    And the bullet of "cooling" sits beside the first line of its title
    And the pilcrow of "cooling" sits on the first line of its title
    And the date of "measure" sits under its title
    And the agent offer on "measure" is not drawn
    When I tap the title of "measure"
    Then the agent offer on "measure" is drawn
    And the agent offer on "licence" is not drawn
    And there should be no page errors

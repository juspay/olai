@scratch:now
Feature: Now shows what your chats and your agenda say is waiting
  The journal draws its Agenda on Now as a part of its own: folded, one line
  saying what is late and due today; unfolded, its rows on a line of time.
  Chat hands Now the chats waiting on your answer, held so they always show,
  then the unread ones. A line whose thing is dealt with leaves at once. Each
  list belongs to its plugin: switch the journal off and its part goes, and
  with Now off both plugins keep running.

  Scenario: Late and due rows are in the Agenda part, late first
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    Then Now has the part "journal"
    And the agenda part says "1 overdue, 1 due today"
    When I unfold the agenda part
    Then the spine's "late" rows are "worktop"
    And the spine's "today" rows are "alcove"
    And there should be no page errors

  Scenario: A row marked Done leaves the Agenda part with no reload
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    And I mark the page
    And I unfold the agenda part
    Then the spine's "late" rows are "worktop"
    When I open another browser tab
    And I show the done nodes
    And I click the title of "worktop"
    And I press "Control+Enter"
    Then the node "worktop" has status "done"
    When I use the original browser tab
    Then the agenda does not list "worktop"
    And the spine's "today" rows are "alcove"
    And the page has not reloaded
    And there should be no page errors

  Scenario: A chat waiting on your answer is listed under Chats, opens its chat, and leaves once answered
    Given I open the app
    And I mark the page
    And Now has no heading "Chats"
    When I open another browser tab
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    When I use the original browser tab
    Then Now lists "kitchen" under "Chats"
    And the line "kitchen" on Now says "waiting on your answer"
    And the line "kitchen" on Now is marked "notice"
    And the line "kitchen" on Now links to "/chat/kitchen"
    When I use the other browser tab
    And I answer the question
    Then the agent is idle
    When I use the original browser tab
    Then no line on Now says "waiting on your answer"
    And the page has not reloaded
    And there should be no page errors

  Scenario: The journal switched off takes its part away and leaves chat's
    Given I open another browser tab
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "ask"
    And the chat shows a question
    When I use the original browser tab
    And I open the app
    And I mark the page
    Then Now lists "kitchen" under "Chats"
    And Now has the part "journal"
    When I open the plugins panel
    And I switch the plugin "journal" off
    And I close the plugins panel
    Then Now has no part "journal"
    And Now lists "kitchen" under "Chats"
    And the page has not reloaded
    And there should be no page errors

  Scenario: With Now switched off, the plugins that hand it lines keep running
    Given I open the app
    And the Now page is drawn
    When I open the plugins panel
    And I switch the plugin "dashboard" off
    Then the plugin "journal" is running
    And the plugin "chat" is running
    When I switch the plugin "dashboard" on
    And I close the plugins panel
    Then Now has the part "journal"
    And there should be no page errors

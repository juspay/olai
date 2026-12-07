@scratch:now
Feature: Now lists what your chats and your agenda say is waiting
  The journal hands Now the rows that are late or due today, late first, each
  linking to its row. Chat hands it the chats waiting on your answer, held so
  they always show, then the unread ones. A line whose thing is dealt with
  leaves at once. Each list belongs to its plugin: switch the journal off and
  its heading goes, and with Now off both plugins keep running.

  Scenario: Late and due rows are listed under Agenda, late first, and a line opens its row
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    Then Now lists "order the worktop, measure the alcove" under "Agenda"
    And the line "order the worktop" on Now is marked "alarm"
    And the line "measure the alcove" on Now is marked "quiet"
    And the line "measure the alcove" on Now says "Today"
    And the line "order the worktop" on Now links to "/#worktop"
    When I click the line "order the worktop" on Now
    Then the node "worktop" is shown
    And the Now page is not drawn
    And there should be no page errors

  Scenario: A row marked Done leaves Now with no reload
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    And I mark the page
    Then Now lists "order the worktop, measure the alcove" under "Agenda"
    When I open another browser tab
    And I show the done nodes
    And I click the title of "worktop"
    And I press "Control+Enter"
    Then the node "worktop" has status "done"
    When I use the original browser tab
    Then Now lists "measure the alcove" under "Agenda"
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
    When I click the line "order the worktop" on Now
    Then the node "worktop" is shown
    And there should be no page errors

  Scenario: The journal switched off takes its heading away and leaves chat's
    Given I open another browser tab
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "ask"
    And the chat shows a question
    When I use the original browser tab
    And I open the app
    And I mark the page
    Then Now lists "kitchen" under "Chats"
    And Now lists "order the worktop" under "Agenda"
    When I open the plugins panel
    And I switch the plugin "journal" off
    And I close the plugins panel
    Then Now has no heading "Agenda"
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
    Then Now lists "order the worktop" under "Agenda"
    And there should be no page errors

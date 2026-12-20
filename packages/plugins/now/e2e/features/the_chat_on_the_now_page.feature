@scratch:now
Feature: The Now page draws the chat that updates it, and a message there is answered there
  One conversation, the chat of `_olai/Now.md`, drawn on the page the agent
  updates. After a pick the page shows it under the header; a message sent there
  is answered there, and a note write asked for there happens.

  Background:
    Given the harness keeps distinct sessions on disk
    And the row "alcove" is due today in "house.olai"

  Scenario: After a pick the chat is on the page, a message is answered there, and a note write asked for there changes the note
    Given the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the Now chat is on the page
    And the Now chat says "This chat changes your notes and mail only in a turn you start. An update changes neither."
    When I ask the Now chat "name worktop"
    Then the Now chat's answer mentions "look at worktop"
    And the Now chat shows my message "name worktop"
    When I ask the Now chat "passage cabinets.md from the corner one has to be a carousel to the corner one has to be a carousel, and the joiner checks it"
    Then the Now chat's last tool call "completed"
    When I open the document "cabinets.md"
    Then the note holds "the joiner checks it"
    And there should be no page errors

  Scenario: The first update is drawn as the plugin's line, not as a message the person typed
    Given the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then the Now chat is on the page
    And the Now chat draws 1 update
    And the Now chat draws no update as my message
    And there should be no page errors

  Scenario: A Refresh pressed while the Now chat starts still updates Now after the page is left
    Given the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent was asked to update Now 1 time
    When I open the outline "house.olai"
    And I open the Chats menu of "/_olai/Now.md"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "/_olai/Now.md" stands "asleep"
    # THE NEXT START HANGS, so the Refresh is sent to a chat that is still
    # starting, and the page that started it is left before it has.
    When the next conversation load will hang
    And I open the app
    Then the agent "/_olai/Now.md" stands "waking"
    When I refresh Now
    Then Now's standing says "Working…"
    When I open the outline "house.olai"
    And the agent is released
    And I open the app
    Then Now's standing says "Updated"
    And the agent was asked to update Now 2 times
    And there should be no page errors

  Scenario: With no agent picked there is no card, and the line asks for one
    When I open the app
    Then the Now agent line reads "pick"
    And Now's line says "Pick an agent for this page"
    And Now's line says "You can talk to it here; it changes your notes and mail only when you ask."
    And the Now chat is not on the page
    And there should be no page errors

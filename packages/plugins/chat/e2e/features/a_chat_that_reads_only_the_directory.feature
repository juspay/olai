@scratch:now @rows-on:mail @mail-himalaya:mailbox @mail-google:granted @mail-doors
Feature: A chat opened to read only the directory calls no other plugin's tools
  A plugin may open a chat that reads and changes nothing, and narrow it to
  the directory olai serves: the Now page opens its chat that way. There, the
  mail plugin's tools are refused whether they change anything or not, while a
  read of an outline answers; in an ordinary chat the same mail call answers.

  Background:
    Given the harness keeps distinct sessions on disk
    And the row "alcove" is due today in "house.olai"
    And I open the app
    And I open the plugins panel
    And I press Connect in the mail row
    And I close the plugins panel

  Scenario: Mail's reads and its archive are refused there, an outline read answers, and an ordinary chat is not refused
    When I pick "Claude Code" to sort Now
    Then Now's standing says "Sorted"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    And I ask the agent "list my inbox"
    Then the chat's last tool call "failed"
    When I ask the agent "read mail thread a1"
    Then the chat's last tool call "failed"
    When I ask the agent "archive mail thread a1"
    Then the chat's last tool call "failed"
    When I ask the agent "olai outlines_index"
    Then the chat's last tool call "completed"
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "list my inbox"
    Then the chat's last tool call "completed"
    And there should be no page errors

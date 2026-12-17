@scratch:good
Feature: The palette groups its rows under headings
  At the root the palette draws its rows under a heading for each group, in
  the order Commands, Chats, Rows and Files. A heading is a signpost, not a
  row: the arrow keys step over it and none can be chosen.

  Background:
    Given I open the outline "house.olai"

  Scenario: A word matching a command, a chat, a row and a file draws four groups
    Given the vault holds "notes/install.md" saying "# Install notes"
    And the harness keeps distinct sessions on disk
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the node "install"
    When I press the palette shortcut
    And I type "install" into the palette
    Then the palette lists the node "install the cabinets"
    And the palette lists the document "notes/install.md"
    And the palette sections are "Commands, Chats, Rows, Files, Capture"
    And the palette draws "Mark: Done" under "Commands"
    And the palette draws "install the cabinets" under "Chats, Rows"
    And the palette draws "Install notes" under "Files"
    And the palette draws "Capture to the Inbox: install" under "Capture"
    And there should be no page errors

  Scenario: A group with no row draws no heading
    When I press the palette shortcut
    And I type "Keyboard shortcuts" into the palette
    Then the palette offers "Keyboard shortcuts"
    And the palette sections are "Commands, Capture"
    And there should be no page errors

  Scenario: An untouched palette draws its rows under headings too
    When I press the palette shortcut
    Then the palette sections are "Commands, Chats, Capture"
    And there should be no page errors

  Scenario: The heading is not a row, so the arrow keys skip it
    When I press the palette shortcut
    Then the palette sections are "Commands, Chats, Capture"
    When I press "ArrowDown"
    Then the palette's active row is "New outline"
    And the palette's active row is a row, not a heading
    When I press "Enter"
    Then the palette placeholder is "notes/plan"
    And there should be no page errors

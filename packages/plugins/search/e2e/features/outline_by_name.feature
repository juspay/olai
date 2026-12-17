@scratch:good
Feature: An outline is findable by its file name
  Background:
    Given I rewrite "Home.olai" as:
      """
      {"id":"home-note","ord":"a0","title":"remember the address","desc":"home"}
      """
    And I rewrite "notes/cabinets.md" as:
      """
      A home for the spare handles.
      """
    And I open the outline "house.olai"

  Scenario: The outline is findable by its file name, under Files, and opens the outline
    When I press the palette shortcut
    And I type "Home" into the palette
    Then the "palette-item" result "Home" has place "Home.olai"
    And node "home-note" ranks before the outline hit "Home.olai"
    And the hit "Home.olai" ranks before the hit "notes/cabinets.md"
    When I point the palette at outline "Home.olai"
    And I press "Enter"
    Then the sidebar marks the outline "Home.olai" as the one open
    And there should be no page errors

  Scenario: Internal outlines are never filename hits
    Given I rewrite "_olai/Inbox.olai" as:
      """
      {"id":"captured","ord":"a0","title":"buy milk"}
      """
    When I press the palette shortcut
    And I type "_olai/Inbox.olai" into the palette
    Then the palette lists no document "_olai/Inbox.olai"
    And there should be no page errors

  Scenario: An agent asking for nodes excludes the matching outline file
    Given a terminal agent is connected to the served directory
    When the terminal agent searches for "Home" with kind "node"
    Then every terminal search hit is a node and includes "home-note"

@scratch:now
Feature: The sorts between the person's messages are one line
  In a conversation the Now page keeps, every row from the plugin's message up
  to the next of the person's is drawn as one line: the newest sort's first
  line, and how many earlier sorts it stands for. A press shows the rows. The
  first sort after a pick is the plugin's line, never the person's bubble.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: Two sorts between two of the person's messages are one line with its count, and a press shows them
    When I open the app
    And I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    And the Now chat draws 1 sort
    When I refresh Now
    Then Now's standing says "Sorted"
    And the Now chat draws 1 sort
    And the Now chat's sort line says "Sort the Now page:"
    And the Now chat's sort line stands for 1 earlier sort
    And the Now chat's sort line says "and 1 earlier"
    When I press the Now chat's sort line
    Then the Now chat shows 2 sort messages
    And there should be no page errors

  Scenario: The first sort is drawn as the plugin's line, not as a message the person typed
    When I open the app
    And I pick "Claude Code" to sort Now
    Then the Now chat is on the page
    And the Now chat draws 1 sort
    And the Now chat draws no sort as my message
    And there should be no page errors

  Scenario: An open range stays open under the sort that lands next
    When I open the app
    And I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    When I refresh Now
    Then Now's standing says "Sorted"
    And the Now chat's sort line stands for 1 earlier sort
    When I press the Now chat's sort line
    Then the Now chat shows 2 sort messages
    And the Now chat's sort line is open
    When I refresh Now
    Then Now's standing says "Sorted"
    And the Now chat's sort line stands for 2 earlier sorts
    And the Now chat's sort line is open
    And the Now chat shows 3 sort messages
    And there should be no page errors

  Scenario: The rows an open range draws survive the sort that lands next
    When I open the app
    And I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    When I refresh Now
    Then Now's standing says "Sorted"
    And the Now chat's sort line stands for 1 earlier sort
    When I press the Now chat's sort line
    Then the Now chat shows 2 sort messages
    When I mark every row of the Now chat
    And I refresh Now
    Then Now's standing says "Sorted"
    And the Now chat shows 3 sort messages
    And the Now chat kept every row it had
    And there should be no page errors

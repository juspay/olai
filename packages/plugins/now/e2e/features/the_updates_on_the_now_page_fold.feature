@scratch:now
Feature: The updates between the person's messages are one line
  In a conversation the Now page keeps, every row from the plugin's message up
  to the next of the person's is drawn as one line: the newest update's first
  line, and how many earlier updates it stands for. A press shows the rows. The
  first update after a pick is the plugin's line, never the person's bubble.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: Two updates between two of the person's messages are one line with its count, and a press shows them
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the Now chat draws 1 update
    When I refresh Now
    Then Now's standing says "Updated"
    And the Now chat draws 1 update
    And the Now chat's update line says "Update the Now page:"
    And the Now chat's update line stands for 1 earlier update
    And the Now chat's update line says "and 1 earlier"
    When I press the Now chat's update line
    Then the Now chat shows 2 update messages
    And there should be no page errors

  Scenario: The first update is drawn as the plugin's line, not as a message the person typed
    When I open the app
    And I pick "Claude Code" to update Now
    Then the Now chat is on the page
    And the Now chat draws 1 update
    And the Now chat draws no update as my message
    And there should be no page errors

  Scenario: An open range stays open under the update that lands next
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I refresh Now
    Then Now's standing says "Updated"
    And the Now chat's update line stands for 1 earlier update
    When I press the Now chat's update line
    Then the Now chat shows 2 update messages
    And the Now chat's update line is open
    When I refresh Now
    Then Now's standing says "Updated"
    And the Now chat's update line stands for 2 earlier updates
    And the Now chat's update line is open
    And the Now chat shows 3 update messages
    And there should be no page errors

  Scenario: The rows an open range draws survive the update that lands next
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I refresh Now
    Then Now's standing says "Updated"
    And the Now chat's update line stands for 1 earlier update
    When I press the Now chat's update line
    Then the Now chat shows 2 update messages
    When I mark every row of the Now chat
    And I refresh Now
    Then Now's standing says "Updated"
    And the Now chat shows 3 update messages
    And the Now chat kept every row it had
    And there should be no page errors

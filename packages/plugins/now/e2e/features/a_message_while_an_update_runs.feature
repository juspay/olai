@scratch:now
Feature: A message sent while an update runs changes things in the turn it opens
  An update's turn is olai's, and the chat's door is closed for it. A message the
  person sends while it runs is held by the agent, and the turn that answers it
  is the person's own: a change asked for there is made, without asking again.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: The changes asked while the update runs are made in the turn the messages opened
    Given the agent holds its next update of Now
    When I open the app
    And I pick "Claude Code" to update Now
    Then the Now chat is on the page
    # THE WORDS GO WHILE THE UPDATE'S TURN IS STILL RUNNING, and each answer is
    # the turn its own message opened after it.
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    And I ask the Now chat "olai outlines_done {\"id\":\"alcove\"}"
    Then the Now chat has no tool call
    When the agent is released
    Then the Now chat's answer mentions "done: order the worktop"
    And the Now chat's answer mentions "done: measure the alcove"
    And there should be no page errors

  Scenario: The line says a held update is working
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    Given the agent holds its next update of Now
    When I refresh Now
    Then the Now chat draws 1 update
    And the Now chat's update line says it is working
    When the agent is released
    Then Now's standing says "Updated"
    And the Now chat's update line stands for 1 earlier update
    And there should be no page errors

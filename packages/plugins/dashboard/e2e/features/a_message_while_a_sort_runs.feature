@scratch:now
Feature: A message sent while a sort runs changes nothing until that sort's turn has ended
  A sort's turn is olai's, and the chat's door is closed for it. A message the
  person sends while it runs is held for the agent, and the turn that answers it
  is not one the person opened: a change asked for inside it is refused in a
  sentence, and the person asks again once the sort's turn has ended.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: The change asked for while the sort runs is refused, and asked again after it is done
    Given the agent holds its next sort of Now
    When I open the app
    And I pick "Claude Code" to sort Now
    Then the Now chat is on the page
    # THE WORDS GO WHILE THE SORT'S TURN IS STILL RUNNING, and the turn that
    # answers them is the one after it.
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    And the agent is released
    Then the Now chat's answer mentions "was refused (read-only)"
    And the agent was asked to sort Now 1 time
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    Then the Now chat's answer mentions "done: order the worktop"
    And there should be no page errors

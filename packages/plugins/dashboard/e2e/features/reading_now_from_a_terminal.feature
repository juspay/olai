@scratch:now
Feature: A program on this machine reads what Now holds
  `olai surface dashboard read` prints what the page holds as one JSON value.
  It reads nothing new and starts no sort, so what it hands a status bar is
  the page a person is looking at: the same lines, in the same order, with the
  agent's own sentence on top.

  Background:
    Given the row "alcove" is due today in "house.olai"

  Scenario: The command's lines are the sorted page's lines
    Given the agent answers Now with "kitchen-week-half"
    And I open the app
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "headline full, focus full, list half, tally half"
    When I read Now from a terminal
    Then the terminal was given the page's lines, in the page's order
    And the terminal was given the page's headline
    And there should be no page errors

  Scenario: A chat waiting on your answer that the agent left out is a count for the terminal too
    Given the harness keeps distinct sessions on disk
    And the agent answers Now with "clearing-the-day"
    And I open the app
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "headline full, tally full, list half, list half"
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "ask"
    And the chat shows a question
    And I open the address "/"
    Then Now's frame counts "Chats: 1" under "Waiting on your answer"
    When I read Now from a terminal
    Then the terminal was given the page's lines, in the page's order
    And the terminal was told 1 of "Chats" waits on your answer, and given none of them
    And there should be no page errors

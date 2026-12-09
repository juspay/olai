@scratch:now
Feature: A program on this machine reads what Now holds
  `olai surface now read` prints what the page holds as one JSON value.
  It reads nothing new and starts no update, so what it hands a status bar is
  the page a person is looking at: the same lines, in the same order, with the
  agent's own sentence on top.

  Background:
    Given the row "alcove" is due today in "house.olai"

  Scenario: The command's lines are the updated page's lines
    Given the agent answers Now with "kitchen-week-half"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now's widgets are "headline full, focus full, list half, tally half"
    When I read Now from a terminal
    Then the terminal was given the page's lines, in the page's order
    And the terminal was given the page's headline
    And there should be no page errors

  Scenario: A chat waiting on your answer is not on Now, not in what the agent updates, and not in what the terminal reads
    # The node's chat and the Now chat are two conversations of one agent, so
    # each gets an identity of its own.
    Given the harness keeps distinct sessions on disk
    And I open the app
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "ask"
    And the chat shows a question
    And I open the address "/"
    And I pick "Claude Code" to update Now
    Then the agent was asked to update Now 1 time
    And the agent's newest update lists nothing under "Chats"
    And Now counts nothing under "Chats"
    And no line on Now says "waiting on your answer"
    When I read Now from a terminal
    Then the terminal was given no list named "Chats"
    And there should be no page errors

  Scenario: The server's address may come before the plugin's name
    Given I open the app
    Then the Now agent line reads "pick"
    When I read Now from a terminal with the address before the plugin's name
    Then the terminal was given no line and no count
    And there should be no page errors

  Scenario: The address may come from the variable
    Given I open the app
    Then the Now agent line reads "pick"
    When I read Now from a terminal with the address from the variable
    Then the terminal was given no line and no count
    And there should be no page errors

  Scenario: With no agent picked, the terminal is given no line and no count
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    Then the Now agent line reads "pick"
    When I read Now from a terminal
    Then the terminal was given no line and no count
    And there should be no page errors

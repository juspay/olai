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
    And the terminal was given no count under "Agenda"
    And the terminal was given the page's Also waiting
    And there should be no page errors

  Scenario: Needs you keeps the first reason while a terminal keeps each widget's own
    Given the agent answers Now with "two-reasons"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now's widgets are "focus full, list full"
    And widget 1 on Now says "Order it first."
    When I read Now from a terminal
    Then the terminal was given each widget's own reasons
    And there should be no page errors

  Scenario: A red tile is red to a terminal
    Given the agent answers Now with "clearing-the-day"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now's widgets are "headline full, tally full, list half, list half"
    And Now's tile "late" is marked "alarm"
    When I read Now from a terminal
    Then the terminal's tile "late" is marked "alarm"
    And there should be no page errors

  Scenario: The line under the heading reads the same to a terminal
    Given the agent answers Now with "kitchen-week-half"
    And I open the app
    Then the Now agent line reads "pick"
    When I read Now from a terminal
    Then the terminal was given the state "pick"
    When I pick "Claude Code" to update Now
    Then Now's standing says "Updated"
    When I read Now from a terminal
    Then the terminal was given the state "updated"
    And there should be no page errors

  Scenario: A line no widget places is the Agenda's part, not a count under Also waiting
    Given the agent answers Now with "worktop-only"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And Now's frame has no "Also waiting"
    When I read Now from a terminal
    Then the terminal was given no count under "Agenda"
    And the agenda part says "1 overdue, 1 due today"
    And the terminal's part "journal" says "1 overdue, 1 due today"
    And there should be no page errors

  Scenario: The terminal is given the board as the page draws it
    Given the agent answers Now with "the-board"
    And I open the app
    And the window is 1900 by 1000
    When I pick "Claude Code" to update Now
    Then Now's widgets are "headline full, day full, list half, list half, timeline full"
    When I read Now from a terminal
    Then the terminal's widgets match the page's order, width and seat
    And the terminal's day is the page's day
    And the terminal's timeline is the page's timeline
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
    And the agenda part says "1 overdue, 1 due today"
    And the terminal's part "journal" says "1 overdue, 1 due today"
    And there should be no page errors

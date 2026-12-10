@scratch:now
Feature: The Now page's chat sits beside the board when there is room, and under it when there is not
  The page measures its OWN width, never the window: at 64rem the chat is a
  20rem column on the right and the board and the Agenda stack on the left;
  narrower, one column in the order board, chat, Agenda.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: On a 1,440-pixel window the chat is right of the board, which keeps its wide layout
    Given the agent answers Now with "the-board"
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "headline full, day full, list half, list half, timeline full"
    And widget 2 on Now is above widget 1
    And widgets 3 and 4 on Now share a row
    And widget 1 on Now is above widget 5
    And the Now chat is on the page
    And the Now chat is to the right of the board
    And the Agenda is under the board and left of the chat
    And the Now page is no wider than the screen
    And there should be no page errors

  Scenario: In a narrow pane the order is the board, the chat, the Agenda
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When the window is 1100 by 900
    Then the Now chat is under the board and over the Agenda
    And the Now page is no wider than the screen
    And there should be no page errors

  @phone
  Scenario: On a phone the order is the board, the chat, the Agenda
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the Now chat is under the board and over the Agenda
    And the Now page is no wider than the screen
    And there should be no page errors

  Scenario: With chat off the board takes the page
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the Now chat is not on the page
    And the board is as wide as the page
    And there should be no page errors

@scratch:now-plugin
Feature: The Now page is a briefing, read down the left with its state beside it
  On a wide page the left column reads date, agent, headline, day ribbon,
  Needs you and the Agenda; the right column reads In motion, Quiet counts,
  Later and the Now chat. On a narrow page or a phone there is one column in
  the phone's order, with the chat before the Agenda. The page measures its
  OWN width, never the window.

  Background:
    Given the row "alcove" is due today in "house.olai"

  Scenario: On a wide window the briefing and the state each keep their column in order
    Given the agent answers Now with "the-board"
    And I open the app
    When I open another browser tab
    And I go to the plugin "bin-day"
    Then the plugin page is "review"
    When I press the plugin page verb
    Then the plugin page is "on"
    When I use the original browser tab
    And I pick "Claude Code" to update Now
    Then Now's widgets are "headline full, day full, list half, list half, timeline full"
    And the left column of Now reads "date line, agent line, headline, day ribbon, Needs you, Agenda"
    And the right column of Now reads "In motion, Quiet counts, Later, Now chat"
    And the Now chat is to the right of the board
    And the Now page is no wider than the screen
    And there should be no page errors

  Scenario: In a narrow window the same briefing reads in one column
    Given the agent answers Now with "the-board"
    And I open the app
    When the window is 900 by 900
    And I open another browser tab
    And I go to the plugin "bin-day"
    Then the plugin page is "review"
    When I press the plugin page verb
    Then the plugin page is "on"
    When I use the original browser tab
    And I pick "Claude Code" to update Now
    Then Now's widgets are "headline full, day full, list half, list half, timeline full"
    And the phone's Now page reads "date line, agent line, headline, day ribbon, Needs you, In motion, Quiet counts, Later, Now chat, Agenda"
    And the Now page is no wider than the screen
    And there should be no page errors

  @phone
  Scenario: On a phone the briefing reads in one column from date to Agenda
    Given the agent answers Now with "the-board"
    And I open the app
    When I open another browser tab
    And I go to the plugin "bin-day"
    Then the plugin page is "review"
    When I press the plugin page verb
    Then the plugin page is "on"
    When I use the original browser tab
    And I pick "Claude Code" to update Now
    Then Now's widgets are "headline full, day full, list half, list half, timeline full"
    And the phone's Now page reads "date line, agent line, headline, day ribbon, Needs you, In motion, Quiet counts, Later, Now chat, Agenda"
    And the Now page is no wider than the screen
    And there should be no page errors

  Scenario: With chat off the board takes the page
    Given the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the Now chat is not on the page
    And the board is as wide as the page
    And there should be no page errors

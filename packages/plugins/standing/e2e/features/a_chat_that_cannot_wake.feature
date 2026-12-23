@scratch:standing
Feature: A run whose chat cannot wake says Starting…, and Pause or the Trash lets go of it
  A run's message waits for its chat. When the chat cannot wake, the chip says
  `Starting…` until something lets go of it: Pause, or the row moved to the
  Trash, ends the run as a failed row and its message is never said.

  Background:
    Given "plants" in "house.olai" runs every day half a day from now
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When the server stops
    And the agent refuses to load a conversation
    And the server starts again on the same port
    And I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the standing chip of "plants" says "Starting…"

  Scenario: Pause lets go of a run that has not started
    When I open the node menu of "plants"
    And I choose "Pause" from the node menu
    Then the runs under "plants" in "house.olai" are "failed"
    And the newest run under "plants" in "house.olai" is titled "Failed: switched off before it started"
    And the standing chip of "plants" says "Off · last run failed"
    And the standing agent was asked 0 times
    And there should be no page errors

  Scenario: Moving the instruction to the Trash lets go of a run that has not started
    When I open the node menu of "plants"
    And I choose "Move to Trash" from the node menu
    And I choose "Move to Trash" from the node menu
    Then the runs under "plants" in "_olai/Trash.olai" are "failed"
    And the newest run under "plants" in "_olai/Trash.olai" is titled "Failed: switched off before it started"
    And the standing agent was asked 0 times
    And there should be no page errors

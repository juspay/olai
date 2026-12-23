@scratch:standing
Feature: No alias, spelling or removed mark lets an agent move a standing instruction
  olai reads the switch, the cursor and a run's state under their own keys
  alone, so an agent that declares another key for one of them, or spells
  one with capitals, moves nothing. No agent may remove the mark that holds an
  instruction's chat to reading, and a run is never said into a chat that has
  lost it.

  Scenario: An agent's aliases for the switch, the cursor and a run, and a capitalised key, move nothing
    Given "plants" in "house.olai" runs every day half a day from now
    When I open the app
    And I open the outline "house.olai"
    And a terminal agent is connected to the served directory
    When the terminal agent calls "outlines_add" with:
      """
      {"file":"_olai/Properties.olai","title":"switch","props":{"type":"standing-on"}}
      """
    And the terminal agent calls "outlines_add" with:
      """
      {"file":"_olai/Properties.olai","title":"cursor","props":{"type":"standing-ran"}}
      """
    And the terminal agent calls "outlines_add" with:
      """
      {"file":"_olai/Properties.olai","title":"state","props":{"type":"standing-run"}}
      """
    And the terminal agent calls "outlines_prop" with:
      """
      {"id":"plants","key":"switch","value":"cucumber"}
      """
    And the terminal agent calls "outlines_prop" with:
      """
      {"id":"plants","key":"cursor","value":"2026-01-01T00:00:00+00:00"}
      """
    And the terminal agent tries "outlines_prop" with:
      """
      {"id":"plants","key":"Standing-On","value":"cucumber"}
      """
    And the terminal agent calls "outlines_add" with:
      """
      {"parent":"plants","title":"Watered everything","props":{"state":"failed"}}
      """
    And I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing chip of "plants" says "Off"
    And the runs under "plants" in "house.olai" are ""
    And the standing agent was asked 0 times
    And there should be no page errors

  Scenario: An agent outside a chat cannot remove the mark that holds an instruction's chat to reading
    Given "plants" in "house.olai" runs every day half a day from now
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the row "plants" in "house.olai" carries "chat-read-only" as "standing"
    When a terminal agent is connected to the served directory
    And the terminal agent tries "outlines_prop" with:
      """
      {"id":"plants","key":"chat-read-only","value":null}
      """
    Then the terminal refusal says "lifting its own restriction"
    And the row "plants" in "house.olai" carries "chat-read-only" as "standing"
    And there should be no page errors

  Scenario: A run is not said into a chat that lost its read-only mark in the file
    Given "plants" in "house.olai" runs every day half a day from now
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I remove "chat-read-only" from "plants" in "house.olai" on disk
    And I write in "house.olai" that "plants" last ran 1 day before its latest time
    Then the runs under "plants" in "house.olai" are "failed"
    And the newest run under "plants" in "house.olai" is titled "Failed: its chat is no longer the read-only one olai opened; turn it on again"
    And the standing agent was asked 0 times
    And there should be no page errors

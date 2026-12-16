@scratch:chat
Feature: A send during node session replacement goes to the new conversation
  Scenario: A delayed browser sends an old-session send to the replacement, once
    Given incoming updates to this browser tab can be held
    And the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the node menu of "install"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "install the cabinets"
    And the node agent's fold is ready
    When I ask the agent "before replacement"
    Then the agent has answered "before replacement" exactly once
    When I remember this conversation as "original"
    And I mark the page
    And I open the fold history
    And I hold incoming updates to the original browser tab
    And I start a fresh session
    And I open another browser tab
    And I unfold node agent "install"
    Then the panel header names the node agent "install the cabinets"
    And the node agent's fold is ready
    And the panel has a different conversation from "original"
    When I remember this conversation as "replacement"
    And I use the original browser tab
    And I ask the agent "draft sent during replacement"
    And I release incoming updates to the original browser tab
    Then the panel is in the remembered conversation "replacement"
    And the chat shows no refusal
    And the chat input reads ""
    And the agent has answered "draft sent during replacement" exactly once
    When I open the fold history
    And I open the past session "before replacement"
    Then the panel is in the remembered conversation "original"
    And the conversation "original" holds no message "draft sent during replacement"
    When I return to the node agent's current session
    Then the panel is in the remembered conversation "replacement"
    When I ask the agent "replacement remains usable"
    Then the agent has answered "replacement remains usable" exactly once
    And the page has not reloaded
    And there should be no page errors

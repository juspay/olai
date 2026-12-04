@scratch:chat
Feature: A chat's own tab opens its earlier chats
  A press on a Chats row opens the chat's own desk — the node zoomed on the
  left and the conversation on its right — and the conversation's CHAT pill
  opens the same list of earlier chats there as it does in the fold under the
  row. Picking one opens it on the page in front.

  The fold under the row stays mounted once it has been opened, so the chat is
  drawn in two places at once: the list is one reader's gesture on ONE of them
  (`src/browser/agents/history.ts`). While the two shared one fact, both lists
  went up together and the hidden one answered the dismissal the press on the
  front list's row made — the row went out from under the pointer and the page
  stayed on the current chat.

  Background:
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "cabinet first session"
    Then the agent has answered "cabinet first session" exactly once
    When I remember this conversation as "first"
    And I start a fresh session
    Then the panel has a different conversation from "first"
    When I ask the agent "cabinet second session"
    Then the agent has answered "cabinet second session" exactly once
    And I remember this conversation as "second"

  Scenario: An earlier chat opens on the chat's own tab, with the fold left open
    When I press the Chats row "install"
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And the panel is in the remembered conversation "second"
    When I open the fold history
    And I open the past session "cabinet first session"
    Then the panel is in the remembered conversation "first"
    And the agent has answered "cabinet first session" exactly once
    And there should be no page errors

  Scenario: An earlier chat opens on the chat's own tab with the fold shut first
    When I close the agent fold
    And I press the Chats row "install"
    Then pane 1 is showing "/chat/install"
    And the panel is in the remembered conversation "second"
    When I open the fold history
    And I open the past session "cabinet first session"
    Then the panel is in the remembered conversation "first"
    And the agent has answered "cabinet first session" exactly once
    And there should be no page errors

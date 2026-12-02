Feature: Codex drives the codex olai downloads, and never one of its own
  The Codex adapter olai ships carries no `codex`. The engine hands it the
  copy agent-distro publishes, downloaded the first time a conversation with
  Codex starts, or the one `OLAI_CODEX` names. The stand-in adapter refuses
  to start without one, as the real one does.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @codex @fetch:codex @scratch:chat
  Scenario: The first Codex conversation downloads codex and drives that copy
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "codex" stands "to-fetch"
    When I pick "codex" in the agent menu
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors

  @codex @scratch:chat
  Scenario: OLAI_CODEX names the codex the adapter drives, and nothing is downloaded
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "codex" stands "here"
    When I pick "codex" in the agent menu
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: none"
    And there should be no page errors

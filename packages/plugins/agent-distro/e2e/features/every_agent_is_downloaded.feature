Feature: Each agent olai downloads is the one that answers
  olai ships no coding agent, so every engine whose own variable names nothing
  is one this row fetches — not just the one its other features happen to use.
  Two of them are the shapes the others are not:

  **Pi is a pair.** olai carries the adapter and downloads the agent, so what
  has to be true is that the downloaded `pi` is the one the adapter is handed.
  The conversation is the proof: the scripted adapter asks the program it was
  given for its version, and that is the only way the copy number can reach the
  answer a person reads.

  **Antigravity CLI is published under a name of its own** (`agy`), which is
  not the word olai calls the engine by (`antigravity`). A scenario says both,
  because the index and the picker are two different vocabularies and nothing
  else in this suite would notice if they stopped lining up.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @pi @fetch:pi @scratch:chat
  Scenario: Pi's adapter is handed the pi olai downloaded
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "pi" stands "to-fetch"
    And the agent menu row for "pi" says it downloads on first use
    When I pick "pi" in the agent menu
    And the node agent's fold is ready
    And I ask the agent "which copy"
    # THE ADAPTER ANSWERED WITH THE AGENT'S COPY NUMBER, which it could only
    # have learnt from the program it was handed: the pair is wired up.
    Then the conversation's latest answer is "copy: 1"
    And the agent line names the version "pi 0.0.0-fake copy 1"
    And there should be no page errors

  @fetch:antigravity @scratch:chat
  Scenario: Antigravity CLI is downloaded under the name agent-distro publishes it as
    # `agy` is what the index is asked for; `antigravity` is what the picker
    # calls it.
    Given the downloads index takes its time over "agy"
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "antigravity" stands "to-fetch"
    And the agent menu row for "antigravity" says it downloads on first use
    When I pick "antigravity" in the agent menu
    Then the node "kitchen" says it is downloading the agent
    When the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And the agent line names the version "agy 0.0.0-fake copy 1"
    And there should be no page errors

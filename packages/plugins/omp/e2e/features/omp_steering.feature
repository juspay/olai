@omp @scratch:chat
Feature: Messages sent while Oh My Pi works go into its current turn
  The Oh My Pi stand-in advertises steering and no prompt queue, and a plain
  prompt sent while a turn streams cancels that turn. A mid-turn message must
  therefore go through steering, and only `injected` means it went in.

  Background:
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready

  Scenario Outline: Normal sends reach the running turn and its busy indicators clear
    When I ask the agent "slow"
    Then the chat shows a running tool call
    And the composer offers an interruption
    When I ask the agent "second message"
    Then the agent's answer mentions "steered mid-turn: second message"
    When I ask the agent "done order"
    Then node "order" is done
    And the agent's answer mentions "steered mid-turn: marked order done."
    And the agent is working
    And the header says the agent is working
    And the chat does not yet show "cancelled"
    When <ending>
    Then the agent is idle
    And the header has stopped saying the agent is working
    And the panel does not say it is busy
    When I ask the agent "hello"
    Then the agent's answer mentions "omp says: hello"
    And the agent is idle

    Examples:
      | ending                |
      | the agent is released |
      | I cancel the turn     |

  Scenario: A failed steer keeps the words, which then end the running turn
    When I ask the agent "fail steering"
    Then the agent is idle
    When I ask the agent "slow"
    Then the agent is working
    # `failed` is not `injected`, so the words come back to olai, which sends
    # them as an ordinary prompt straight away. They are answered, and omp ends
    # the running turn for them, as a plain prompt mid-turn does on this wire.
    When I ask the agent "done order"
    Then node "order" is done
    And the chat says the turn was cancelled
    And the agent is idle

  Scenario: A steer arriving after completion starts a tracked normal turn
    When I ask the agent "slow steering"
    Then the agent is idle
    When I ask the agent "slow"
    Then the agent is working
    When I ask the agent "done order"
    And the agent is released
    Then node "order" is done
    And the agent is idle
    And the header has stopped saying the agent is working
    And the panel does not say it is busy

  Scenario: Cancelling while a steer is in flight does not start another turn
    When I ask the agent "slow steering"
    Then the agent is idle
    When I ask the agent "slow"
    Then the agent is working
    When I ask the agent "done order"
    And I cancel the turn
    Then the chat shows my message "done order" as "refused"
    And the agent is idle
    And node "order" is not done
    And the panel does not say it is busy

@pi @scratch:chat
Feature: Interrupting pi while it works
  The pi stand-in advertises steering, as pi-acp 0.0.36 does, and keeps a queue
  of its own: a plain prompt sent while a turn runs waits its turn. Interrupt
  goes through `_session/steering`, and only `injected` means the words went
  into the running turn. The outcomes are pi-acp 0.0.36's, read from source at
  v0.0.36, not recorded.

  Background:
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready

  Scenario Outline: Interrupt reaches the running turn, and its busy indicators clear
    When I ask the agent "slow"
    Then the chat shows a running tool call
    And the composer offers an interruption
    When I interrupt the agent with "second message"
    Then the agent's answer mentions "steered mid-turn: second message"
    When I interrupt the agent with "done order"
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
    Then the agent's answer mentions "pi says: hello"
    And the agent is idle

    Examples:
      | ending                |
      | the agent is released |
      | I cancel the turn     |

  Scenario: A failed steer's words are still answered, after the running turn
    When I ask the agent "fail steering"
    Then the agent is idle
    When I ask the agent "slow"
    Then the agent is working
    # `failed` is not `injected`, so the words come back to olai, which sends
    # them as an ordinary prompt. pi queues it behind the running turn rather
    # than ending that turn.
    When I interrupt the agent with "done order"
    Then the chat eventually shows "Queued message (position 1)."
    And node "order" is not done
    And the chat does not yet show "cancelled"
    When the agent is released
    Then node "order" is done
    And the chat eventually shows "marked order done"
    And the agent is idle

  Scenario: A steer arriving after the turn ended becomes an ordinary turn, heard once
    When I ask the agent "slow steering"
    Then the agent is idle
    When I ask the agent "slow"
    Then the agent is working
    # The steer is answered only once the turn it arrived in has stopped, so
    # pi says `promptRequired` and the words go as an ordinary prompt.
    When I interrupt the agent with "done order"
    And the agent is released
    Then node "order" is done
    And the agent has answered "marked order done" exactly once
    And the agent is idle
    And the header has stopped saying the agent is working
    And the panel does not say it is busy

  Scenario: Cancelling while a steer is in flight starts no turn
    When I ask the agent "slow steering"
    Then the agent is idle
    When I ask the agent "slow"
    Then the agent is working
    When I interrupt the agent with "done order"
    And I cancel the turn
    Then the chat shows my message "done order" as "refused"
    And the agent is idle
    And node "order" is not done
    And the panel does not say it is busy

@scratch:now
Feature: A message sent while an update runs changes things in the turn it opens
  An update's turn is olai's, and the chat's door is closed for it. A message the
  person sends while it runs waits, marked queued, until that turn has ended; the
  turn that answers it is the person's own, and a change asked for there is made,
  without asking again.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: The changes asked while the update runs are made in the turn the messages opened
    Given the agent holds its next update of Now
    When I open the app
    And I pick "Claude Code" to update Now
    Then the Now chat is on the page
    # THE WORDS GO WHILE THE UPDATE'S TURN IS STILL RUNNING, and each answer is
    # the turn its own message opened after it.
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    And I ask the Now chat "olai outlines_done {\"id\":\"alcove\"}"
    # ... AND THEY WAIT, drawn as any other waiting message is: nothing has
    # asked the agent for anything yet, and nothing can pre-empt the update.
    Then the Now chat shows my message "olai outlines_done {\"id\":\"worktop\"}" as waiting
    And the Now chat shows my message "olai outlines_done {\"id\":\"alcove\"}" as waiting
    And the Now chat says a message would wait
    And the Now chat offers no interruption
    And the Now chat has no tool call
    When the agent is released
    Then the Now chat's answer mentions "done: order the worktop"
    And the Now chat's answer mentions "done: measure the alcove"
    And there should be no page errors

  Scenario: A message that waits is answered after the person stops the update
    Given the agent holds its next update of Now
    When I open the app
    And I pick "Claude Code" to update Now
    Then the Now chat is on the page
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    Then the Now chat shows my message "olai outlines_done {\"id\":\"worktop\"}" as waiting
    # STOP REACHES THE UPDATE'S TURN AND NOT THE WAITING MESSAGE: the update
    # ends, and the words go as a turn of their own — so the strip that says a
    # turn is running goes from the update's straight into theirs.
    When I press "Cancel" in the Now chat
    Then the Now chat's answer mentions "done: order the worktop"
    And there should be no page errors

  @codex
  Scenario: The same change on an agent that refuses a message sent while it works
    Given the agent holds its next update of Now
    When I open the app
    And I pick "Codex" to update Now
    Then the Now chat is on the page
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    Then the Now chat shows my message "olai outlines_done {\"id\":\"worktop\"}" as waiting
    # CODEX DREW INTERRUPT AND NO PROMISE BEFORE THIS: the pair below is the
    # one `bound` changes, and both are false without it.
    And the Now chat says a message would wait
    And the Now chat offers no interruption
    When the agent is released
    Then the Now chat's answer mentions "done: order the worktop"
    And there should be no page errors

  Scenario: The line says a held update is working
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    Given the agent holds its next update of Now
    When I refresh Now
    Then the Now chat draws 1 update
    And the Now chat's update line says it is working
    When the agent is released
    Then Now's standing says "Updated"
    And the Now chat's update line stands for 1 earlier update
    And there should be no page errors

@node-idle-fast
Feature: Node agent idle timers preserve read conversations and durable conversations
  @scratch:lanes @agent-stored
  Rule: Boot has no foreground conversation
    Scenario: Stored conversations do not wake a node agent before a tab opens one
      Given I open the outline "lanes.olai"
      Then all bound node agents are asleep
      And there should be no page errors

  @scratch:chat
  Rule: Reading and ongoing work own the live scopes
    Background:
      Given the harness keeps distinct sessions on disk
      And I open the outline "house.olai"
      And I narrow the window
      When I open the node menu of "install"
      And I choose "Start an agent" from the node menu
      Then the panel header names the node agent "install the cabinets"
      And the node agent's fold is ready
      When I remember this conversation as "cabinet"
      And I mark the page

    Scenario: Leaving a retained conversation lets it sleep and resume the same transcript
      When I ask the agent "before idle eviction"
      Then the agent has answered "before idle eviction" exactly once
      When I fold node agent "install"
      And I open the node menu of "order"
      And I choose "Start an agent" from the node menu
      Then the panel header names the node agent "order the new cabinets"
      And the node agent's fold is ready
      When I remember this conversation as "foreground"
      # A FOLD FOLDED SHUT HOLDS NO SEAT. On `master` this line expected
      # `install`'s shut fold to keep it idle; it changes because the human
      # changed the rule. `order`, whose fold is open, stays idle.
      Then the agent "install" stands "asleep"
      And the agent "order" remains "idle" across two idle deadlines
      And the panel is in the remembered conversation "foreground"
      When I click the outline "yard.olai"
      Then the agent "install" stands "asleep"
      When I press the agent "install"
      Then the panel is in the remembered conversation "cabinet"
      And the agent has answered "before idle eviction" exactly once
      When I ask the agent "after idle eviction"
      Then the agent has answered "after idle eviction" exactly once
      # The done-nodes flip belongs to a page made of rows, and this one is the
      # chat: it is made below, in the outline, where the row is read.
      When I ask the agent "done order"
      Then the agent is idle
      # The conversation is the page the row opened; the row this asserts is a
      # SIBLING, so the file view is where it is drawn.
      When I return to the conversation's outline
      And the node agent's fold is ready
      And I show the done nodes
      Then node "order" is done
      And the chat shows no refusal
      And the page has not reloaded
      And there should be no page errors

    Scenario: A background question prevents eviction and remains answerable past the idle deadline
      When I ask the agent "askstrict"
      Then the chat shows a question
      When I type "answer after idle deadlines" into the question's "note" box
      And I fold node agent "install"
      And I open the node menu of "order"
      And I choose "Start an agent" from the node menu
      Then the panel header names the node agent "order the new cabinets"
      And the node agent's fold is ready
      And the agent "install" remains "needs-you" across two idle deadlines
      When I press the agent "install"
      Then the panel is in the working conversation "cabinet"
      And the question's "note" box still reads "answer after idle deadlines"
      When I type "2" into the question's "howMany" box
      And I answer the question
      Then the agent is idle
      And the agent's answer mentions "answer after idle deadlines"
      When I fold node agent "install"
      And I press the agent "order"
      Then the panel header names the node agent "order the new cabinets"
      When I click the outline "yard.olai"
      Then the agent "install" stands "asleep"
      When I press the agent "install"
      Then the panel is in the remembered conversation "cabinet"
      And the agent's answer mentions "answer after idle deadlines"
      And the page has not reloaded
      And there should be no page errors

    Scenario: A background watcher prevents eviction until its completion is delivered
      When I ask the agent "watch"
      Then the agent is idle
      And the strip says "kolu fleet watch" is running
      When I fold node agent "install"
      And I open the node menu of "order"
      And I choose "Start an agent" from the node menu
      Then the panel header names the node agent "order the new cabinets"
      And the node agent's fold is ready
      And the agent "install" remains "idle" across two idle deadlines
      When I press the agent "install"
      Then the panel is in the remembered conversation "cabinet"
      And the strip says "kolu fleet watch" is running
      When the agent is released
      Then the chat says nothing is running in the background
      And the chat says that task ended "failed"
      When I fold node agent "install"
      And I press the agent "order"
      When I click the outline "yard.olai"
      Then the agent "install" stands "asleep"
      When I press the agent "install"
      Then the panel is in the remembered conversation "cabinet"
      And the chat says nothing is running in the background
      And the page has not reloaded
      And there should be no page errors

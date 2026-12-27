@codex @scratch:chat
Feature: Codex subagents and background terminals are visible
  These fixtures use codex-acp's native child sessions and AIR async tasks.
  They deliberately reuse tool IDs across sessions and carry no Claude metadata.

  Background:
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the outline "house.olai"
    And I open the "codex" agent on node "kitchen"
    And the node agent's fold is ready

  Scenario: Subagent tools have their own door and never merge with root tools
    When I ask the agent "native agents"
    Then the agent is idle
    And the conversation carries none of the subagent's calls
    And the chat does not yet show "Private child report"
    And the call that spawned it offers a door to 2 calls, as "explore the outline"
    When I unfold the tool call
    Then the tool call is reporting "Private child report"
    When I open the agent's work from the transcript
    Then the agent's work is open, and it is "explore the outline"
    And the agent's work shows 2 calls
    And transcript grips leave the lane rail and words clear
    And the open agent's work contains "child command output" but not "root command output"
    And I can close the agent's work

  Scenario Outline: The live subagent strip clears when the turn ends
    When I ask the agent "native slow"
    Then the strip lists 1 agents still out
    When I open "explore the outline" from the strip
    Then the agent's work shows 2 calls
    When <ending>
    Then the agent is idle
    And the strip lists no agent still out
    And the header has stopped saying the agent is working

    Examples:
      | ending                |
      | the agent is released |
      | I cancel the turn     |

  Scenario: Nested subagents stay inside their parent agent's work
    When I ask the agent "native nested"
    Then the agent is idle
    And the call that spawned it offers a door to 3 calls, as "explore the outline"
    When I open the agent's work from the transcript
    Then the agent's work shows 3 calls
    When I open "inspect nested work" from the open agent's work
    Then the agent's work is open, and it is "inspect nested work"
    And the agent's work shows 1 calls
    And the open agent's work contains "nested command output" but not "child command output"
    When I return to the parent agent "explore the outline"
    Then the agent's work is open, and it is "explore the outline"
    And the agent's work shows 3 calls

  Scenario: A child permission remains visible and attributed to the child
    When I ask the agent "native asks"
    Then the chat shows a question
    And the question's lane names itself, as "explore the outline"
    When I choose "Allow Once"
    And I answer the question
    Then the agent is idle

  Scenario Outline: A background terminal survives the turn and ends in its own words
    When I ask the agent "native watch <state>"
    Then the agent is idle
    And the chat says a background task is watching "watch files"
    And the strip says "watch files" is running
    When I ask the agent "hello"
    Then the agent is idle
    And the strip says "watch files" is running
    When the agent is released
    Then the chat says that task ended "<state>"
    And the chat says no background task is still running
    And the agent is idle

    Examples:
      | state     |
      | completed |
      | failed    |
      | stopped   |

  Scenario: A child elicitation without a tool ID still names the child
    When I ask the agent "native elicits"
    Then the chat shows a question
    And the question's lane names itself, as "explore the outline"
    When I choose "Upper cabinets"
    And I answer the question
    Then the agent is idle

  @agent-stored
  Scenario: Loading a stored conversation restores child work and an active terminal
    Given node "order" in "house.olai" is tied to the stored "codex" conversation "an older conversation"
    When I press the agent "order"
    Then the opened conversation carries the title "an older conversation"
    And the call that spawned it offers a door to 2 calls, as "explore the outline"
    And the strip says "watch files" is running
    When the agent is released
    Then the chat says that task ended "stopped"
    And the chat says no background task is still running

  @agent-stored
  Scenario: Activity from a conversation left behind cannot populate the new one
    Given node "install" in "house.olai" is tied to the stored "codex" conversation "an older conversation"
    When I press the agent "install"
    Then the strip says "watch files" is running
    When I open the outline "house.olai"
    And I open the "codex" agent on node "order"
    And the node agent's fold is ready
    And the agent is released
    And I ask the agent "hello"
    Then the agent's answer mentions "hello"
    And the strip lists no agent still out
    And the chat says no background task is still running

  Scenario: A child agent's terminal remains visible after the child finishes
    When I ask the agent "native child-watch"
    Then the agent is idle
    And the strip lists no agent still out
    And the strip says "watch files" is running
    When I open the agent's work from the transcript
    Then the agent's work is open, and it is "supervise files"
    And the chat says a background task is watching "watch files"
    When the agent is released
    Then the chat says that task ended "failed"
    And the chat says no background task is still running

  # A command that streamed nothing gets its whole output when it finishes.
  Scenario: A command's output that never streamed is shown once, then its exit status
    When I ask the agent "native recovered unstreamed"
    Then the agent is idle
    When I unfold the tool call
    Then the tool call shows "first half" once
    And the tool call shows "second half" once
    And terminal output contains "Exit 0"

  # The part streaming missed arrives when the command finishes. Only that
  # part is held to once: the terminal keeps the part that streamed and the
  # whole output is drawn under it, so that part shows twice
  # (@kolu/acp-client's to fix; held by the @skip scenario below).
  Scenario: A command's output that streamed only in part is shown whole, then its exit status
    When I ask the agent "native recovered partly"
    Then the agent is idle
    When I unfold the tool call
    Then the tool call shows "second half" once
    And terminal output contains "Exit 0"

  # kolu: @kolu/acp-client keeps the terminal pane beside the whole output the
  # completion carries, so the part that streamed shows twice (named on PR #827).
  # The @skip comes off in the change that moves olai's kolu pin past the fix.
  @skip
  Scenario: A command's output that streamed only in part shows every line once
    When I ask the agent "native recovered partly"
    Then the agent is idle
    When I unfold the tool call
    Then the tool call shows "first half" once
    And the tool call shows "second half" once

Feature: Antigravity CLI as a chat agent
  olai runs the `agy` that `OLAI_AGY` names — the agent-distro copy otherwise —
  and starts it as `agy acp --process-per-session`. The stand-in here
  (`e2e/fake/agy.ts`) speaks the frame shapes recorded from `agy` 1.6.4 with
  invented values — olai's tools loaded on demand and called through
  `call_mcp_tool` — and keeps 1.5.19's up-front `mcp_<server>_<tool>` call,
  which Google's page still documents. It refuses to start under any other
  command line, so every scenario that reaches a turn is also the proof that
  both arguments arrive.

  Background:
    Given I open the outline "house.olai"
    And I show the done nodes
    And I mark the page

  @antigravity @scratch:chat
  Scenario: The node menu offers Antigravity CLI by its own name
    When I open the node menu of "kitchen"
    Then chat's "Start an agent" in the node menu opens a submenu
    When I open the node menu's "Start an agent" agents
    # The name is kolu's (`antigravityVocab.displayName`), the one a kolu
    # terminal row running `agy` is labelled with too.
    Then the node menu's "Start an agent" offers the agents "Claude Code|Antigravity CLI"

  @antigravity @scratch:chat
  Scenario: A turn with Antigravity CLI, from the box to the answer
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    Then the header names the agent "antigravity"
    And the header draws that agent's own mark
    When I ask the agent "hello"
    Then the chat eventually shows "agy says: hello"
    And the page has not reloaded
    And there should be no page errors

  @antigravity @scratch:chat
  Scenario: One of olai's own tools, loaded on demand, runs without a question
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    # agy 1.6.4 first reads its own copy of the tool's description (two file
    # rows), then calls `call_mcp_tool` naming server `olai` and tool
    # `outlinesDone` apart, and asks. olai handed `olai`, so olai answers and
    # the card never appears.
    And I ask the agent "done order"
    Then the chat eventually shows "marked order done"
    And the chat shows no question
    And node "order" is done
    # The lookups are drawn as the file reads they are, under agy's own path.
    And the chat's tool calls mention, in order, "instructions.md|outlinesDone.json|Mark done"
    # The answer is read out of the completion's JSON text and drawn.
    And the chat says the write "Done"
    When I press the node "order" in the write
    Then the node "order" is focused
    And the page has not reloaded

  @antigravity @scratch:chat
  Scenario: A tool of a server olai did not hand, loaded on demand, is put to the person
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    # The same call naming a server that is not olai's: a person is asked.
    And I ask the agent "foreign"
    Then the chat shows a question
    When I choose "Deny"
    And I answer the question
    Then the chat eventually shows "the other server's call was refused"

  @antigravity @scratch:chat
  Scenario: An on-demand call that states no server is put to the person
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    # `call_mcp_tool` with a `ToolName` and no `ServerName`: nothing says whose
    # tool it is, so nothing answers for it. Not recorded; the stand-in's own.
    And I ask the agent "nameless"
    Then the chat shows a question
    When I choose "Deny"
    And I answer the question
    Then the chat eventually shows "the nameless call was refused"

  @antigravity @scratch:chat
  Scenario: One of olai's own tools, loaded up front, runs without a question
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    # The up-front spelling, last recorded on agy 1.5.19 and still documented
    # by Google for an eager tool: olai's tools reach `agy` under jointless
    # names, so `mcp_olai_outlinesDone` has one reading — olai's own.
    And I ask the agent "eager done order"
    Then the chat eventually shows "marked order done"
    And the chat shows no question
    And node "order" is done
    And the chat shows a tool call named "Mark done"

  @antigravity @scratch:chat
  Scenario: A name another server could hold is put to the person
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    # Up front, `mcp_olai_outlines_done` reads as olai's `outlines_done`, or as
    # the tool `done` of a server called `olai_outlines`. More than one reading
    # is the person's.
    And I ask the agent "eager shadow order"
    Then the chat shows a question
    And node "order" is not done
    When I choose "Deny"
    And I answer the question
    Then the chat eventually shows "not allowed to mark order done"
    And node "order" is not done

  @antigravity @scratch:chat @signin
  Scenario: Signing in is a command to run by hand, and nothing is started
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    When I type "/login" into the chat
    And I send the chat message
    Then the panel offers a sign-in
    # Google documents `agy acp --login` for signing in from a terminal; whether
    # it reads a pasted code from a pipe is not tried, so the card shows the
    # command with the file olai runs in front of it, and has no button.
    And the sign-in shows "terminal-login" as a command to run by hand
    And the command to run by hand includes "e2e/fake/agy acp --login"
    And no Antigravity CLI sign-in was started

  @antigravity @scratch:chat
  Scenario: The agent's options are drawn as settings, and the header names the model
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    Then the panel header names the model "Invented Model A"
    When I choose the chat model "Invented Model B"
    Then the panel header names the model "Invented Model B"
    When I open the session settings
    And I set session setting "Thinking" to "deep"
    And I set session setting "Mode" to "careful"
    And I open the session settings
    And I ask the agent "settings"
    Then the agent's answer mentions "model=invented-model-b, thought_level=deep, mode=careful"

  @antigravity @scratch:chat
  Scenario: A new conversation opens in agy's auto mode
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    # The stand-in opens a session in its ordinary mode; `auto` is there only
    # because olai asked for it with `session/set_mode` as the session opened.
    When I open the session settings
    Then session setting "Mode" is "auto"

  @antigravity @scratch:chat
  Scenario: Without an auto mode, the conversation says so and runs on agy's own default
    Given this machine's agy offers no auto mode
    When I open the "Antigravity CLI" agent on node "kitchen"
    And the node agent's fold is ready
    # Optional, not required: a refused mode is said in the conversation, and
    # agy's default mode, which asks about more, stands.
    Then the chat eventually shows "was not selected"
    When I open the session settings
    Then session setting "Mode" is "standard"
    When I open the session settings
    And I ask the agent "hello"
    Then the chat eventually shows "agy says: hello"

  @antigravity @agent-stored @scratch:chat
  Scenario: A node tied to a stored conversation reopens it
    Given node "kitchen" in "house.olai" is tied to the stored "antigravity" conversation "an Antigravity conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    Then the header names the agent "antigravity"
    And the chat eventually shows "agy remembers this conversation"
    # A reopened conversation is asked for the mode again: the stand-in's
    # stored session comes back in its ordinary mode.
    When I open the session settings
    Then session setting "Mode" is "auto"

  @opencode @scratch:chat
  Scenario: With `OLAI_AGY` empty, agy is not offered and the plugins panel says so
    When I open the node menu of "kitchen"
    Then chat's "Start an agent" in the node menu opens a submenu
    When I open the node menu's "Start an agent" agents
    Then the node menu's "Start an agent" offers the agents "Claude Code|OpenCode"
    When I press "Escape"
    And I open the plugins panel
    Then the Antigravity CLI inspector row explains its absence under Needs attention

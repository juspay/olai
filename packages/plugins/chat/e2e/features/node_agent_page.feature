@agent-review @scratch:chat
Feature: A node's page holds its memory and conversation
  Background:
    When I narrow the window

  Scenario: Opening the page keeps the fold's draft and puts memory before conversation
    Given I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I type "keep this cabinet draft" into the chat
    And I follow the agent's show-in-outline link
    Then the unified destination row "install" is selected
    When I zoom into the node "install"
    Then the zoomed node is "install"
    And the node page conversation is ready for "install"
    And the chat input reads "keep this cabinet draft"
    And the agent page puts its line before properties and memory before conversation
    And the node "install" shows the property "chat-agent-session" holding "claude:fake-session-1"
    When I send the chat message
    Then the agent has answered "keep this cabinet draft" exactly once
    And there should be no page errors

  Scenario Outline: Sending from a plain node starts its agent and delivers the queued message on <screen>
    Given I open the plain node composer for "install"
    Then the plain node composer says "Ask about install the cabinets…" and "Sending starts an agent here · Memory: 2 rows"
    When I send "done hinges" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    And "house.olai" holds a node marked done titled "pick the hinges"
    And the node "install" shows the property "chat-agent-session" holding "claude:fake-session-1"
    And there should be no page errors

    Examples:
      | screen  |
      | desktop |

    @phone
    Examples:
      | screen |
      | phone  |

  Scenario: A held opening keeps its page-owned message until the new composer arrives
    Given I open the plain node composer for "install"
    When the next agent boot will hang
    And I send "queued on the page" from the plain node composer
    Then the plain node composer is starting
    When the agent is released
    Then the node page conversation is ready for "install"
    And the agent has answered "queued on the page" exactly once
    And there should be no page errors

  # Until the fresh start's open is released, the old conversation is still on
  # the page with its box live. A message sent there belongs to the new chat.
  Scenario: A message sent while Fresh start opens goes to the new conversation
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    When I ask the agent "for the new chat"
    Then the old box says the agent is starting, with my message waiting
    And the conversation "before" holds no message "for the new chat"
    When the agent is released
    Then the panel has a different conversation from "before"
    And the agent has answered "for the new chat" exactly once
    And the chat input reads ""
    And there should be no page errors

  # An agent may answer a fresh start with the conversation it already had,
  # as this one does unless it keeps distinct sessions. The row already names
  # that conversation, so the start is refused as changing nothing, and the
  # message waits in the box, sent once when it is sent again.
  Scenario: A message sent while Fresh start opens is answered once when the agent keeps its conversation
    Given I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    When I ask the agent "for the same chat"
    Then the old box says the agent is starting, with my message waiting
    When the agent is released
    Then the fresh-session control refuses "nothing would change" and allows retry
    And the chat input reads "for the same chat"
    And the conversation "before" holds no message "for the same chat"
    When I send the chat message
    Then the agent has answered "for the same chat" exactly once
    And the chat input reads ""
    And there should be no page errors

  @claude @signin
  Scenario: A message sent while Fresh start stops at a sign-in waits in the box for the conversation the sign-in opens
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    When the agent needs a sign-in
    And I ask the agent "for after the sign-in"
    Then the old box says the agent is starting, with my message waiting
    When the agent is released
    Then the panel offers a sign-in
    When I press the sign-in for "claude-ai-login"
    And I type "123456" into the sign-in
    Then the panel has a different conversation from "before"
    And the chat input reads "for after the sign-in"
    When I remember this conversation as "after"
    Then the conversation "after" holds no message "for after the sign-in"
    And there should be no page errors

  Scenario: Two messages sent while Fresh start opens reach the new conversation in order, once each
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    When I ask the agent "first for the new chat"
    And I ask the agent "second for the new chat"
    Then the old box says the agent is starting, with my message waiting
    And the conversation "before" holds no message "first for the new chat"
    And the conversation "before" holds no message "second for the new chat"
    When the agent is released
    Then the panel has a different conversation from "before"
    And the agent has answered "first for the new chat" exactly once
    And the agent has answered "second for the new chat" exactly once
    And my messages "first for the new chat" and "second for the new chat" stand in that order
    And there should be no page errors

  Scenario: Words typed while Fresh start opens are in the new conversation's box
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    When I type "still deciding the handles" into the chat
    And the agent is released
    Then the panel has a different conversation from "before"
    And the chat input reads "still deciding the handles"
    And there should be no page errors

  Scenario: A Fresh start refused while it opens sends nothing and leaves the words in the box
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    When the agent refuses to new a conversation
    And I ask the agent "for a chat that never opens"
    Then the old box says the agent is starting, with my message waiting
    And the conversation "before" holds no message "for a chat that never opens"
    When the agent is released
    Then the panel is in the remembered conversation "before"
    And the chat input reads "for a chat that never opens"
    And the conversation "before" holds no message "for a chat that never opens"
    And there should be no page errors

  @codex
  Scenario: A plain page uses the chosen engine
    Given I open the plain node composer for "install"
    When I choose "codex" in the plain node composer
    And I send "page engine choice" from the plain node composer
    Then the node page conversation is ready for "install"
    And the header names the agent "codex"
    And the agent has answered "page engine choice" exactly once
    And the node "install" shows the property "chat-agent-session" holding "codex:fake-session-1"

  Scenario: A page transcript grows beyond a fold's height and the pane follows its newest line
    Given I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I ask for a tall page answer
    Then the agent is idle
    And the page transcript is unbounded and its composer is on screen

  # A phone has no height to spare for a pinned head. Held at the top, the
  # breadcrumbs, a display-size title and the agent's line took half the screen,
  # the pinned composer took a third, and the transcript read through a slot of
  # four lines between them. The title, squeezed beside its standing, wrapped
  # one word per line and made the head taller still. What stays pinned now is
  # the node's name on one line, so the reader still knows what the chat is about.
  @phone
  Scenario: A phone page gives its conversation the screen
    Given I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    And the page title has the phone's whole line
    When I ask for a tall page answer
    Then the agent is idle
    And the page transcript is unbounded and its composer is on screen
    When I scroll to the bottom of the page
    Then the page head has scrolled away and the transcript has most of the screen
    And the node's name is pinned on one line under the chrome
    # …and back at the head, the head covers it again.
    And the page title has the phone's whole line
    And there should be no page errors

  # The strips are standing facts — which tools, who is still out, what may
  # ring — and the page's scroll is the PANE's, so drawn above the transcript
  # they left with the memory above them. A reader at the newest line is the
  # one who wonders whether an agent is still out.
  Scenario: A page pins what its conversation has standing over the scroll
    Given I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I ask for a tall page answer
    Then the agent is idle
    When I ask the agent "subagent slow"
    Then the strip lists 1 agents still out
    When I scroll to the bottom of the page
    Then the page's standing strips are on screen in its pinned head
    When I open "read every note" from the strip
    Then the agent's work is open, and it is "read every note"
    When the agent is released
    Then the strip lists no agent still out
    And there should be no page errors

  @node-idle-fast
  Scenario: Leaving the page releases both slot faces' shared reading
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "store this page conversation" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I open the outline "yard.olai"
    Then the agent "install" stands "asleep"

  @no-agent
  Scenario: A plain page with no installed engine starts nothing
    Given I open the plain node composer for "install"
    Then the plain node composer has no available engine
    And the agent start pill on "install" is absent
    And there should be no page errors

  Scenario Outline: Fresh start and writable history share the page on <screen>
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "page first session" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent has answered "page first session" exactly once
    When I remember this conversation as "first"
    Then the page has fresh start above its fold history
    When I request a fresh session without confirming
    Then the panel is in the remembered conversation "first"
    When I cancel the fresh session
    Then the panel is in the remembered conversation "first"
    When I request a fresh session without confirming
    And I confirm the fresh session
    Then the panel has a different conversation from "first"
    And the chat is empty
    When I ask the agent "page current session"
    Then the agent has answered "page current session" exactly once
    When I remember this conversation as "current"
    And I open the fold history
    Then the panel says this agent has had 1 past session
    When I open the past session "page first session"
    Then the panel is in the remembered conversation "first"
    When I ask the agent "done hinges"
    Then the agent is idle
    And "house.olai" holds a node marked done titled "pick the hinges"
    And node "install" still binds remembered conversation "current" in "house.olai"
    When I return to the node agent's current session
    Then the panel is in the remembered conversation "current"
    And there should be no page errors

    Examples:
      | screen  |
      | desktop |

    @phone
    Examples:
      | screen |
      | phone  |


  @scroll-review
  Scenario: A split agent page pins its head and composer around one scroll
    Given I open the outline "house.olai"
    When I alt-click the zoom of "install"
    And I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    When I ask for a tall page answer
    Then the agent is idle
    And pane 1 has one agent page scroller with pinned head and send
    When I resize the split window to 1600 by 600
    Then the split workspace stays within the window
    When I resize the split window to 1600 by 1000
    Then the split workspace stays within the window
    When I scroll pane 1 to the bottom
    And I ask the agent "hold"
    Then pane 1 follows new agent text at the bottom
    When I scroll pane 1 back to its memory
    Then the agent page memory is visible below its pinned head
    And pane 1 stays on its memory while the agent streams
    When the agent is released
    Then the agent is idle
    When I ask the agent "subagent"
    And I open the agent's work from the transcript
    Then the agent's work shows 2 calls
    And the page's agent shelf uses the pane scroll
    And pane 1 has one agent page scroller with pinned head and send
    And the split workspace stays within the window

  @node-idle-fast
  Scenario: Rebuilding chat releases an open fold and its reading
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "keep this conversation"
    Then the agent is idle
    When I open the plugins panel
    And I switch the plugin "chat" off
    Then no agent fold is open
    When I switch the plugin "chat" on
    And I press "Escape"
    Then the agent "install" stands "asleep"
    And no agent fold is open


  Scenario: Trashing a working agent stops its process and removes its standing
    Given I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent "install" stands "working"
    When I open the node menu of "install"
    And I choose "Move to Trash" from the node menu
    And I choose "Move to Trash" from the node menu
    Then the agents roster holds 0 agents
    And no agent fold is open
    And the held agent process has exited

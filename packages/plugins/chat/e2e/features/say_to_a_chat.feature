@scratch:chat
Feature: Saying something to a chat without opening it
  A person running several chats can say something to one of them from where
  they are. **Say** on a row of **Chats**, the palette row **Say to a chat**,
  and `Cmd`/`Ctrl` + `U` all open one step inside the palette. The palette row
  and the key list the awake chats and light none of them, so nothing is aimed
  until the person aims it; **Say** on a row arrives aimed at that row's chat.

  While it is aimed the step names its chat in its crumb, in the line above
  `Enter`, and on the send's hint. `Enter` sends and stays: the page, the tab in
  front and the pane with the caret are what they were, the line empties, and
  the chat's row says **Sent** before it goes back to saying how the chat
  stands.

  Background:
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready

  # ── the doors, and nothing aimed until it is aimed ─────────────────────

  Scenario: Say on a row arrives aimed at that row's chat, named in three places
    When I press Say on the Chats row "order"
    Then Say to a chat is aimed at "order"
    And the Say crumb reads "order the new cabinets" with its state dot
    And the line above Enter reads "Enter sends this to order the new cabinets."
    And the line above Enter means "idle"
    And the Enter hint reads "Send to order the new cabinets, stay here"

  @wire
  Scenario: The palette row lists the awake chats and lights none of them until one is chosen
    When I press the palette shortcut
    And I type "Say to a chat" into the palette
    And I press "Enter"
    Then Say to a chat lists "kitchen, order"
    And no chat is lit in Say to a chat
    And every chat Say to a chat lists wears its state dot
    # NOTHING LIT IS NOTHING CHOSEN: Enter sends nothing, aims nothing, and
    # closes nothing.
    When I mark the wire
    And I press "Enter"
    Then the command palette is open
    And Say to a chat lists "kitchen, order"
    And Say to a chat is not aimed
    And nothing was sent to a chat since the mark
    # A LETTER NARROWS THE LIST AND LIGHTS THE FIRST MATCH.
    When I type "order" into the palette
    Then Say to a chat lists "order"
    And the chat lit in Say to a chat is "order"
    When I press "Enter"
    Then Say to a chat is aimed at "order"

  Scenario: The down arrow lights the first chat, and Backspace on an empty line goes back with nothing lit
    When I press the palette shortcut
    And I type "Say to a chat" into the palette
    And I press "Enter"
    And I press "ArrowDown"
    Then the chat lit in Say to a chat is "kitchen"
    When I press "Enter"
    Then Say to a chat is aimed at "kitchen"
    When I press "Backspace"
    Then Say to a chat is not aimed
    And Say to a chat lists "kitchen, order"
    And no chat is lit in Say to a chat

  # ── finding a chat by what is typed ───────────────────────────────────

  Scenario: Typed words find a chat in any order, in its name or in the line under it
    When I ask the agent "the walnut sample arrived"
    And the agent is idle
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press "ControlOrMeta+u"
    Then Say to a chat lists "install, kitchen, order"
    And Say to a chat shows "you said: the walnut sample arrived" under "order"
    When I type "cabinets" into the palette
    Then Say to a chat lists "install, order"
    When I type "  order   cabinets " into the palette
    Then Say to a chat lists "order"
    When I type "cabinets" into the palette
    Then Say to a chat lists "install, order"
    When I type "new cabinets" into the palette
    Then Say to a chat lists "order"
    When I type "cabinets order" into the palette
    Then Say to a chat lists "order"
    When I type "walnut" into the palette
    Then Say to a chat lists "order"
    When I type "sample" into the palette
    Then Say to a chat lists "order"
    When I type "WALNUT" into the palette
    Then Say to a chat lists "order"
    When I type "order walnut" into the palette
    Then Say to a chat lists "order"
    When I type "order cabinets" into the palette
    Then Say to a chat lists "order"
    And the chat lit in Say to a chat is "order"
    When I press "Enter"
    Then Say to a chat is aimed at "order"
    And there should be no page errors

  Scenario: Words no awake chat holds list nothing, and the box says so in place of the hint
    When I ask the agent "the walnut sample arrived"
    And the agent is idle
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press "ControlOrMeta+u"
    Then Say to a chat lists "install, kitchen, order"
    And Say to a chat shows "you said: the walnut sample arrived" under "order"
    And the palette hint says "Awake chats only."
    And the palette shows no line for an empty list
    When I type "zzzz" into the palette
    Then Say to a chat lists ""
    And the palette's empty list says "No awake chat matches"
    And the palette has no hint
    # KITCHEN IS IN ONE CHAT'S NAME AND WALNUT IN ANOTHER'S LINE.
    When I type "kitchen walnut" into the palette
    Then Say to a chat lists ""
    And the palette's empty list says "No awake chat matches"
    And the palette has no hint
    # SPACES ONLY ARE NOTHING TYPED, to the palette and to the step alike.
    When I type "   " into the palette
    Then Say to a chat lists "install, kitchen, order"
    And the palette hint says "Awake chats only."
    And the palette shows no line for an empty list
    And no chat is lit in Say to a chat
    When I type "" into the palette
    Then Say to a chat lists "install, kitchen, order"
    And the palette hint says "Awake chats only."
    And the palette shows no line for an empty list
    And there should be no page errors

  Scenario: With no chat awake the box says so once, typed or not
    When I open the Chats menu of "kitchen"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "kitchen" stands "asleep"
    When I open the Chats menu of "order"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "order" stands "asleep"
    When I press "ControlOrMeta+u"
    Then the palette hint says "No chat is awake. Only awake chats are offered."
    And Say to a chat lists ""
    And the palette shows no line for an empty list
    When I type "kitchen" into the palette
    Then the palette's empty list says "No chat is awake. Only awake chats are offered."
    And Say to a chat lists ""
    And the palette has no hint
    And there should be no page errors

  # PUT TO SLEEP FROM A SECOND BROWSER TAB while the box stays open, as for
  # an aimed box below: the palette is modal in the tab it is open in.
  Scenario: What the box says for nothing found follows the chats while it stays open
    When I open the Chats menu of "kitchen"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "kitchen" stands "asleep"
    When I press "ControlOrMeta+u"
    Then Say to a chat lists "order"
    # AN ASLEEP CHAT'S NAME FINDS NOTHING: only awake chats are offered.
    When I type "kitchen" into the palette
    Then Say to a chat lists ""
    And the palette's empty list says "No awake chat matches"
    And the palette has no hint
    When I type "zzzz" into the palette
    Then Say to a chat lists ""
    And the palette's empty list says "No awake chat matches"
    When I open another browser tab
    And I open the Chats menu of "order"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "order" stands "asleep"
    When I use the original browser tab
    Then the command palette is open
    And the palette's empty list says "No chat is awake. Only awake chats are offered."
    And the palette has no hint
    And there should be no page errors

  # ── sending, and staying ──────────────────────────────────────────────

  Scenario: Enter sends to an idle chat and stays where it is
    When I note where I am
    And I press Say on the Chats row "order"
    And I type "hello from the palette" into the palette
    And I press "Enter"
    Then the Chats row "order" says Sent
    And Say to a chat is aimed at "order"
    And the Say box holds ""
    And I am where I was
    When I press "Escape"
    And I press the Chats row "order"
    Then the agent's answer mentions "hello from the palette"

  @wire
  Scenario: Enter with nothing typed sends nothing and keeps the step aimed
    When I press Say on the Chats row "order"
    And I mark the wire
    And I press "Enter"
    Then Say to a chat is aimed at "order"
    And the Say box holds ""
    And nothing was sent to a chat since the mark

  Scenario: Open this chat goes where a press on its row goes, and sends nothing
    When I press Say on the Chats row "order"
    And I press Open this chat
    Then the command palette is closed
    And the Chats row "order" is current

  # ── the last two turns, live ──────────────────────────────────────────

  Scenario: The box shows the chat's last two turns in full, and says the earlier ones are in the chat
    When I ask the agent "the first of three"
    And the agent is idle
    And I ask the agent "the second of three"
    And the agent is idle
    And I ask the agent "the third of three"
    And the agent is idle
    And I press Say on the Chats row "order"
    Then the Say turns show "the second of three"
    And the Say turns show "the third of three"
    And the Say turns do not show "the first of three"
    And the Say turns say earlier messages are in the chat

  Scenario: A long reply scrolls, and the area opens at its end
    When I ask the agent "flood"
    And the agent is idle
    And I press Say on the Chats row "order"
    Then the Say turns show "line 39"
    And the Say turns scroll, and stand at their end

  Scenario: A reply written while the box is open is drawn as it comes and followed, unless the person scrolled up
    When I ask the agent "flood"
    And the agent is idle
    And I press Say on the Chats row "order"
    And I type "talkative" into the palette
    And I press "Enter"
    Then the Say turns show "still working 2"
    And the Say turns stand at their end
    When I scroll the Say turns up
    Then the Say turns show "still working 6"
    And the Say turns stay where I left them

  # OLAI'S NOTE UNDER THE FIRST MESSAGE is the same folded line in the box,
  # opens in place there, and leaves the box following the next reply.
  Scenario: Olai's line in the box opens and shuts in place, and the next reply is still followed
    When I ask the agent "name order"
    And the agent is idle
    And I press Say on the Chats row "order"
    Then olai's line in the Say turns says "olai told the agent how to use this node" and is closed
    When I press olai's line in the Say turns
    Then olai's line in the Say turns stayed where it was pressed
    And olai's note stands open in the Say turns, in 4 lines from olai
    When I press olai's line in the Say turns
    Then olai's line in the Say turns stayed where it was pressed
    And olai's note in the Say turns is folded again
    When I type "flood" into the palette
    And I press "Enter"
    Then the Say turns show "line 39"
    And once the reply is over the Say turns stand at their end

  # A CHAT SHAPED LIKE A REAL ONE: turns already in the box before it opens, a
  # long reply, and a tool call (the first scenario has three turns, the
  # middle one a tool call; the scrolling ones have a tool call in the box).
  # With two turns already in the box, a send drops the oldest from its top,
  # and the area is shorter for a moment before the new words make it taller
  # again.
  Scenario: With three turns before it, one a tool call, a plain message sent from the box is followed to the end of its reply
    When I ask the agent "flood"
    And the agent is idle
    And I ask the agent "twice"
    And the agent is idle
    And I ask the agent "flood"
    And the agent is idle
    And I press Say on the Chats row "order"
    And I type "a plain message" into the palette
    And I press "Enter"
    Then the Say turns show "you said: a plain message"
    And once the reply is over the Say turns stand at their end

  Scenario: With two turns before it, a long reply asked for from the box is followed to its last line
    When I ask the agent "flood"
    And the agent is idle
    And I ask the agent "flood"
    And the agent is idle
    And I press Say on the Chats row "order"
    And I type "flood" into the palette
    And I press "Enter"
    Then the Say turns show "line 39"
    And once the reply is over the Say turns stand at their end

  Scenario Outline: Only the two turns scroll in the box, at <width> by <height>
    When I ask the agent "flood"
    And the agent is idle
    And I ask the agent "twice"
    And the agent is idle
    And the window is <width> by <height>
    And I press Say on the Chats row "order"
    Then the Say turns show "said the same thing twice."
    And the Say turns are the one thing in the box that scrolls
    And the box does not scroll
    And the palette's footer ends at the bottom of the box

    Examples:
      | width | height |
      | 1280  | 1400   |
      | 390   | 844    |

  # THE BOX IS CAPPED at about the height it had before the scrolling fix, on
  # a wide window: longer turns scroll inside the reading area. A narrow
  # window keeps its sheet, pinned top and bottom.
  Scenario Outline: The box is no taller than its cap at <width> by <height>
    When I ask the agent "flood"
    And the agent is idle
    And I ask the agent "twice"
    And the agent is idle
    And the window is <width> by <height>
    And I press Say on the Chats row "order"
    Then the Say turns show "said the same thing twice."
    And the box is no taller than its cap
    And the box reaches its cap
    And the Say turns are the one thing in the box that scrolls
    And the box does not scroll
    And the palette's footer is inside the window
    And the palette's footer ends at the bottom of the box
    And the Say turns stand at their end

    Examples:
      | width | height |
      | 1440  | 900    |
      | 1280  | 1400   |

  # SHORT TURNS: the box draws the last two, and a chat's first reply carries
  # the teaching the stand-in echoes, so the first is asked past.
  Scenario: With short turns the box is shorter than its cap and nothing in it scrolls
    When I ask the agent "hello"
    And the agent is idle
    And I ask the agent "short one"
    And the agent is idle
    And I ask the agent "short two"
    And the agent is idle
    And the window is 1440 by 900
    And I press Say on the Chats row "order"
    Then the Say turns show "you said: short two"
    And the Say turns show "you said: short one"
    And the box is shorter than its cap
    And nothing in the box scrolls
    And the box does not scroll
    And the palette's footer ends at the bottom of the box

  Scenario Outline: The send buttons stay in the window at <width> by <height>
    When I ask the agent "flood"
    And the agent is idle
    And the window is <width> by <height>
    And I press Say on the Chats row "order"
    Then the Say turns show "line 39"
    And the palette's footer is inside the window
    And the box does not scroll

    Examples:
      | width | height |
      | 1280  | 330    |
      | 844   | 390    |
      | 700   | 330    |

  Scenario Outline: The two turns start under the typed line at <width> by <height>
    When I ask the agent "flood"
    And the agent is idle
    And the window is <width> by <height>
    And I press Say on the Chats row "order"
    Then the Say turns show "line 39"
    And the Say turns start under the typed line

    Examples:
      | width | height |
      | 390   | 844    |
      | 700   | 1000   |

  # NO FLOOR FOR THE TWO TURNS: in a window too short for them they get no
  # room at all, and what the box is for — the typed line and the send — is
  # still in the window and still sends.
  Scenario: In a window too short for the two turns, the box still sends
    When I ask the agent "flood"
    And the agent is idle
    And the window is 1280 by 250
    And I press Say on the Chats row "order"
    Then the Say turns get no room for a line
    And the palette's footer is inside the window
    And the box does not scroll
    When I type "sent from a short window" into the palette
    And I press "Enter"
    # THE SEND, read where the short window still shows it: the chat's row
    # in the sidebar, and the emptied box.
    Then the Chats row "order" says Sent
    And the Say box holds ""

  # ── answers ───────────────────────────────────────────────────────────

  Scenario: A press on a question's choice answers it and stays in the box
    When I ask the agent "ask"
    Then the Chats row "order" stands "needs-you"
    When I note where I am
    And I press Say on the Chats row "order"
    Then the line above Enter means "asking"
    And the line above Enter reads "order the new cabinets is waiting on your answer."
    And the Say box asks "Which cabinets should I order?" with the choices "oak, birch"
    When I press the Say choice "oak"
    Then the Chats row "order" stands "idle"
    And the Say turns show "you answered"
    And the Say turns show "oak"
    And the Say box asks nothing
    And Say to a chat is aimed at "order"
    And I am where I was

  Scenario: A typed line answers a waiting question in the person's own words
    When I ask the agent "ask"
    Then the Chats row "order" stands "needs-you"
    When I press Say on the Chats row "order"
    And I type "walnut, please" into the palette
    And I press "Enter"
    Then the Chats row "order" stands "idle"
    And the Say turns show "walnut, please"
    And the Say box asks nothing
    And the Say box holds ""

  Scenario: A question with several parts is not cut down: its words, and the way into the chat
    When I ask the agent "askstrict"
    Then the Chats row "order" stands "needs-you"
    When I press Say on the Chats row "order"
    Then the Say box asks "How many cabinets?" and offers to open the chat instead of a form
    When I press Open this chat on the question
    Then the command palette is closed
    And the Chats row "order" is current

  # A choice pressed in the box without the preview it came with would be
  # answered blind, so a question whose options carry previews is held whole
  # nowhere but the chat.
  Scenario: A question whose options carry previews is not answered blind: its words, and the way into the chat
    When I ask the agent "ask previews"
    Then the Chats row "order" stands "needs-you"
    When I press Say on the Chats row "order"
    Then the Say box asks "Which cabinets should I order?" and offers to open the chat instead of a form
    When I press Open this chat on the question
    Then the command palette is closed
    And the Chats row "order" is current

  # ── the key, and the second way ───────────────────────────────────────

  Scenario: Cmd/Ctrl + U opens the choosing step with nothing chosen, and works while typing in a row without touching it
    When I press "ControlOrMeta+u"
    Then Say to a chat lists "kitchen, order"
    And no chat is lit in Say to a chat
    When I press "Escape"
    And I click the title of "install"
    And I press "ControlOrMeta+u"
    Then Say to a chat lists "kitchen, order"
    When I press "Escape"
    Then the row "install" still reads "install the cabinets"
    When I press the palette shortcut
    And I type "keyboard shortcuts" into the palette
    And I choose "Keyboard shortcuts" from the palette
    Then the shortcuts are showing
    And the shortcuts list "Say to a chat" as "⌘U / Ctrl+U"
    And the shortcuts list "Take a step's second way, where the step offers one" as "⌘Enter / Ctrl+Enter"

  Scenario: Both send hints are drawn while the step is aimed, each naming the chat
    When I press Say on the Chats row "order"
    Then the Enter hint reads "Send to order the new cabinets, stay here"
    And the second hint reads "Send and open order the new cabinets"

  Scenario: Cmd/Ctrl + Enter sends and opens a chat that has no tab of its own yet
    When I note where I am
    And I press Say on the Chats row "order"
    And I type "hello, and open" into the palette
    And I press "ControlOrMeta+Enter"
    Then the command palette is closed
    And a new tab was opened
    And the Chats row "order" is current
    And the agent's answer mentions "hello, and open"

  Scenario: Cmd/Ctrl + Enter brings forward the tab a chat already has
    When I press the Chats row "order"
    Then the Chats row "order" is current
    When I press tab 0
    And I note where I am
    And I press Say on the Chats row "order"
    And I type "hello again" into the palette
    And I press "ControlOrMeta+Enter"
    Then the command palette is closed
    And no new tab was opened
    And the Chats row "order" is current
    And the agent's answer mentions "hello again"

  @wire
  Scenario: Cmd/Ctrl + Enter with nothing typed opens the chat and sends nothing
    When I press Say on the Chats row "order"
    And I mark the wire
    And I press "ControlOrMeta+Enter"
    Then the command palette is closed
    And the Chats row "order" is current
    And nothing was sent to a chat since the mark

  # ── the chat's name, everywhere it is said ────────────────────────────

  Scenario: Choosing another chat changes the crumb, the line above Enter and the hints together
    When I press Say on the Chats row "order"
    Then the Say crumb reads "order the new cabinets" with its state dot
    When I press "Backspace"
    And I type "kitchen" into the palette
    And I press "Enter"
    Then Say to a chat is aimed at "kitchen"
    And the Say crumb reads "kitchen remodel #home" with its state dot
    And the line above Enter reads "Enter sends this to kitchen remodel #home."
    And the Enter hint reads "Send to kitchen remodel #home, stay here"
    And the second hint reads "Send and open kitchen remodel #home"

  # ── the line above Enter, said before Enter, and what the send then does ─

  Scenario: A chat whose agent advertised a queue: the line says it keeps the message, which waits its turn
    When I ask the agent "hold"
    Then the agent is working
    When I press Say on the Chats row "order"
    Then the line above Enter means "kept"
    And the line above Enter reads "order the new cabinets is working. Claude Code keeps your message and answers it when this turn is over."
    And the line above Enter is drawn plain
    When I type "after this turn" into the palette
    And I press "Enter"
    Then the chat shows my message "after this turn" as waiting
    When the agent is released
    Then the agent's answer mentions "after this turn"
    And the Say turns draw a tool call as one line

  # THE AGENT'S OWN WORD AT ITS HANDSHAKE: the Codex stand-in advertises
  # steering and no queue, so a busy send is steered into the running turn.
  @codex
  Scenario: A chat whose agent steers a busy send into its turn: the line says so, and the message goes in
    When I open the "Codex" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent is working
    When I press Say on the Chats row "install"
    Then the line above Enter means "taken"
    And the line above Enter reads "install the cabinets is working. Your message goes into what Codex is doing now."
    And the line above Enter is drawn plain
    When I type "second message" into the palette
    And I press "Enter"
    Then the agent's answer mentions "steered mid-turn: second message"
    And the agent is working

  # THE AGENT'S OWN WORD AT ITS HANDSHAKE, a second time: the Oh My Pi
  # stand-in advertises steering and no queue, and a plain prompt mid-turn
  # would cancel its turn, so a busy send is steered into the running turn.
  @omp
  Scenario: A chat whose agent would cancel for a plain prompt: the line says the message goes in, and it does
    When I open the "Oh My Pi" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "slow"
    Then the chat shows a running tool call
    When I press Say on the Chats row "install"
    Then the line above Enter means "taken"
    And the line above Enter reads "install the cabinets is working. Your message goes into what Oh My Pi is doing now."
    And the line above Enter is drawn plain
    When I type "hello" into the palette
    And I press "Enter"
    Then the agent's answer mentions "steered mid-turn: hello"
    And the agent is working

  # NOTHING SAID by the agent: a Claude Code stand-in whose handshake
  # advertises neither a queue nor steering, so the box makes no promise for
  # it — the same rule the composer keeps.
  Scenario: A chat whose agent said nothing about a message mid-turn: the line says so, loudly
    When the agent advertises nothing about itself
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent is working
    And the composer says nothing about queueing
    When I press Say on the Chats row "install"
    Then the line above Enter means "unsaid"
    And the line above Enter reads "install the cabinets is working. Claude Code has not said what it does with a message while it works."
    And the line above Enter is drawn so it cannot be missed
    When I type "after all that" into the palette
    And I press "Enter"
    Then the chat shows my message "after all that" as waiting
    When the agent is released
    Then the agent's answer mentions "after all that"

  # OLAI'S OWN TURN IN AN ORDINARY CHAT, which is the case `bound` decides for
  # every agent: the sleep pass holds its turn open, and Codex — which steers a
  # busy send and promises nothing — is still promised the wait.
  @codex @sleep-fast @git:repo
  Scenario: While olai tidies a chat's memory, the line says the message is kept, and the message waits
    When the next sleep holds its turn open
    And I open the "Codex" agent on node "install"
    And the node agent's fold is ready
    And I open the node menu of "install"
    And I choose "Sleep when idle" from the node menu
    Then the vault node "install" has property "chat-agent-sleep" holding "on"
    And the memory under "install" has moved
    Then the sleep item says "running"
    When I press Say on the Chats row "install"
    Then the line above Enter means "kept"
    And the line above Enter reads "install the cabinets is working. Codex keeps your message and answers it when this turn is over."
    When I type "after the tidy" into the palette
    And I press "Enter"
    Then the chat shows my message "after the tidy" as waiting
    When the agent is released
    Then the agent's answer mentions "after the tidy"
    And there should be no page errors

  # A LINE SAID WHILE THE CHAT'S FRESH START OPENS is for the new
  # conversation, as one sent from the chat's own box is.
  Scenario: Said while the chat's Fresh start opens, a line goes to the new conversation once
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    When I press Say on the Chats row "order"
    And I type "said while it opens" into the palette
    And I press "Enter"
    Then the old box says the agent is starting, with my message waiting
    And the conversation "before" holds no message "said while it opens"
    When the agent is released
    Then the Chats row "order" says Sent
    And the Say box holds ""
    When I press "Escape"
    Then the panel has a different conversation from "before"
    And the agent has answered "said while it opens" exactly once
    And the chat input reads ""
    And there should be no page errors

  @node-idle-fast
  Scenario: A chat that falls asleep under the box is said to be asleep, and Enter wakes it and sends
    Given I mark the page
    # SOMETHING SAID FIRST, so the conversation is one the agent can load
    # again when it is woken.
    When I ask the agent "remember the alcove"
    And the agent is idle
    And I click the outline "yard.olai"
    And I press Say on the Chats row "order"
    Then the line above Enter means "asleep"
    And the line above Enter reads "order the new cabinets is asleep. Enter wakes it and sends this."
    And Say to a chat is aimed at "order"
    When I type "wake up and answer" into the palette
    And I press "Enter"
    Then the Say turns show "wake up and answer"
    And the Chats row "order" stands "idle"
    And the page has not reloaded

  # A FOLD FOLDED SHUT holds no seat, so with its outline in front the chat
  # falls asleep under the box; the box was opened while it was awake, since
  # Say is offered on awake chats only. `Enter` wakes it and sends.
  @node-idle-fast
  Scenario: A chat that falls asleep under the box, its fold shut and its outline in front, is said to be asleep, and Enter wakes it and sends
    When I ask the agent "remember the alcove"
    And the agent is idle
    And I close the agent fold
    And I press Say on the Chats row "order"
    Then the line above Enter means "asleep"
    When I type "wake up and answer" into the palette
    And I press "Enter"
    Then the Say turns show "you said: wake up and answer"
    And the Chats row "order" stands "idle"
    When I press "Escape"
    And I open the agent fold again
    Then the agent has answered "wake up and answer" exactly once
    And the agent has answered "remember the alcove" exactly once
    And there should be no page errors

  # PUT TO SLEEP BY HAND while the box is open: from a second browser tab,
  # which is how a person with two windows does it — the palette is modal in
  # the one it is open in.
  Scenario: A chat put to sleep from another window while the box is open on it is said to be asleep, and Enter wakes it and sends
    Given I mark the page
    When I ask the agent "remember the alcove"
    And the agent is idle
    And I press Say on the Chats row "order"
    Then the line above Enter means "idle"
    When I open another browser tab
    And I open the Chats menu of "order"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "order" stands "asleep"
    When I use the original browser tab
    Then the line above Enter means "asleep"
    And the line above Enter reads "order the new cabinets is asleep. Enter wakes it and sends this."
    And Say to a chat is aimed at "order"
    When I type "awake again" into the palette
    And I press "Enter"
    Then the Chats row "order" says Sent
    And the agent's answer mentions "awake again"
    And the Chats row "order" stands "idle"
    And the page has not reloaded

  # ── what the box reads, and what it asks for ──────────────────────────

  @wire
  Scenario: Opening the box asks the server about no conversation and opens no subscription: it reads the one already held
    When I ask the agent "the first of two"
    And the agent is idle
    And I press Say on the Chats row "order", marking the wire first
    Then the Say turns show "the first of two"
    And nothing was asked of the server about a conversation since the mark

  Scenario: Asleep chats are not offered; a chat that wakes is, and one that sleeps is not
    When I open the Chats menu of "kitchen"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "kitchen" stands "asleep"
    When I press the palette shortcut
    And I type "Say to a chat" into the palette
    And I press "Enter"
    Then Say to a chat lists "order"
    When I press "Escape"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "awake now"
    Then the agent is idle
    When I press "ControlOrMeta+u"
    Then Say to a chat lists "install, order"

  Scenario: Escape closes the box and puts the caret back where it was
    When I type "half typed" into the chat
    Then the chat input still has the caret
    When I note where the caret is
    And I press "ControlOrMeta+u"
    Then the command palette is open
    When I press "Escape"
    Then the command palette is closed
    And the caret is back where it was
    And the chat input still has the caret

  # ── the decisions, one each ───────────────────────────────────────────

  @wire
  Scenario: The box takes no file and offers no command list
    When I press Say on the Chats row "order"
    And I mark the wire
    And I give the Say box a file, by a drop and by a paste
    And I type "/" into the palette
    Then the Say box offers no command list
    And the Say box holds "/"
    And nothing was uploaded since the mark
    And nothing was sent to a chat since the mark

  # A SEND REFUSED FOR WANT OF A SEAT. The chat the box is open on is put to
  # sleep from a second browser tab, and eight agents are started there, each
  # left holding a question so none can be put to sleep to make room. The
  # first tab is on another outline, so nothing there holds a seat.
  Scenario: A send refused for want of a seat says why in the box and keeps the words, and Enter sends them once a seat is free
    When I ask the agent "remember the alcove"
    And the agent is idle
    And I rewrite "capacity.olai" as:
      """
      {"id":"task-1","ord":"a0","title":"capacity task 1"}
      {"id":"task-2","ord":"a1","title":"capacity task 2"}
      {"id":"task-3","ord":"a2","title":"capacity task 3"}
      {"id":"task-4","ord":"a3","title":"capacity task 4"}
      {"id":"task-5","ord":"a4","title":"capacity task 5"}
      {"id":"task-6","ord":"a5","title":"capacity task 6"}
      {"id":"task-7","ord":"a6","title":"capacity task 7"}
      {"id":"task-8","ord":"a7","title":"capacity task 8"}
      """
    And I click the outline "yard.olai"
    And I press Say on the Chats row "order"
    When I open another browser tab
    And I open the Chats menu of "order"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "order" stands "asleep"
    When I open the outline "capacity.olai"
    And I start chats on tasks 1 to 8, each "asking a question"
    When I use the original browser tab
    Then the line above Enter means "asleep"
    When I type "words for a full house" into the palette
    And I press "Enter"
    Then the palette says "All 8 agents are awake — put one to sleep in Chats. Your message was kept."
    And the Say box holds "words for a full house"
    And Say to a chat is aimed at "order"
    And the agent "order" stands "asleep"
    # A SEAT FREES, and the same words go with the next Enter.
    When I use the other browser tab
    And I open the Chats menu of "task-1"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "task-1" stands "asleep"
    When I use the original browser tab
    And I press "Enter"
    Then the Chats row "order" says Sent
    And the Say box holds ""
    And the Say turns show "words for a full house"
    And the agent "order" stands "idle"

  Scenario: A send refused for want of a seat with Cmd/Ctrl + Enter still opens the chat, with the words in its box and the reason on the conversation
    When I ask the agent "remember the alcove"
    And the agent is idle
    And I rewrite "capacity.olai" as:
      """
      {"id":"task-1","ord":"a0","title":"capacity task 1"}
      {"id":"task-2","ord":"a1","title":"capacity task 2"}
      {"id":"task-3","ord":"a2","title":"capacity task 3"}
      {"id":"task-4","ord":"a3","title":"capacity task 4"}
      {"id":"task-5","ord":"a4","title":"capacity task 5"}
      {"id":"task-6","ord":"a5","title":"capacity task 6"}
      {"id":"task-7","ord":"a6","title":"capacity task 7"}
      {"id":"task-8","ord":"a7","title":"capacity task 8"}
      """
    And I click the outline "yard.olai"
    And I press Say on the Chats row "order"
    When I open another browser tab
    And I open the Chats menu of "order"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "order" stands "asleep"
    When I open the outline "capacity.olai"
    And I start chats on tasks 1 to 8, each "asking a question"
    When I use the original browser tab
    And I type "words for the chat itself" into the palette
    And I press "ControlOrMeta+Enter"
    Then the command palette is closed
    And the Chats row "order" is current
    And the panel is waiting for a seat, saying "All 8 agents are awake — put one to sleep in Chats."
    And the chat refusal says "All 8 agents are awake — put one to sleep in Chats. Your message was kept."
    And the agent "order" stands "asleep"
    # THE WORDS ARE THE CHAT'S OWN: when a seat frees, the chat opens where it
    # waited, and its box holds them.
    When I use the other browser tab
    And I open the Chats menu of "task-1"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "task-1" stands "asleep"
    When I use the original browser tab
    Then the agent "order" stands "idle"
    And the chat input reads "words for the chat itself"

  Scenario: A draft belongs to the chat: words left in the box are in the chat's own box
    When I press Say on the Chats row "order"
    And I type "half a thought" into the palette
    And I press "Escape"
    And I press the Chats row "order"
    Then the chat input reads "half a thought"

  @alerts
  Scenario: A chat the box is open on counts as watched: its question raises nothing, and its reply is read
    Given the notification worker is ready
    When I ask the agent "ask later"
    And I close the agent fold
    And I press Say on the Chats row "order"
    And the agent is released
    Then the Chats row "order" stands "needs-you"
    And no notification has been raised
    And no chime rang
    When I press the Say choice "oak"
    Then the Chats row "order" stands "idle"
    And the Chats row "order" is not unread

  # THE CONTROL for the one above: a reply the box is not aimed at does mark
  # its chat's row unread, so "not unread" there is the box's doing.
  Scenario: A reply to a chat the box is not open on still marks that chat's row unread
    When I ask the agent "hold"
    Then the agent is working
    When I close the agent fold
    And I press Say on the Chats row "kitchen"
    And the agent is released
    Then the Chats row "order" is unread

  @alerts
  Scenario: A chat the box is not open on still raises its question
    Given the notification worker is ready
    When I ask the agent "ask later"
    And I close the agent fold
    And I press Say on the Chats row "kitchen"
    And the agent is released
    Then a notification says "Waiting on your answer"
    And the chime rang

  # ── a typed step of another plugin, a phone, and chat switched off ───

  Scenario: Cmd/Ctrl + Enter in the chat's own box still sends
    When I type "sent with the other key" into the chat
    And I press "ControlOrMeta+Enter"
    Then the agent's answer mentions "sent with the other key"

  Scenario: Ctrl + Enter in a row's completion list still marks the row done, and is not taken by the list or by the palette
    # The list layer answers the second way only to the palette's box, so a
    # completion list inside a row reads the key as it did: the row's mark,
    # with the typed words kept as typed and the highlighted suggestion not
    # taken.
    Given I show the done nodes
    When I click the title of "install"
    And I type " #ho"
    Then the completions list "#home"
    When I press "Control+Enter"
    Then the node "install" has status "done"
    And the command palette is closed
    And "house.olai" holds a node titled "install the cabinets #ho"

  @phone
  Scenario: On a phone, Say on a row in the drawer opens the step, which sends and answers, and Send and open opens the chat
    When I ask the agent "ask"
    # A thumb typing has the keyboard up and no bar of buttons under it, so
    # the keyboard goes down before the bar is reached for.
    And I put the keyboard down
    And I tap the thumb "Chats"
    And I press Say on the Chats row "order"
    Then Say to a chat is aimed at "order"
    When I press the Say choice "birch"
    Then the Say turns show "birch"
    When I type "from the phone" into the palette
    And I press the palette submit
    Then the Say turns show "from the phone"
    When I type "and open it" into the palette
    Then the palette's second way names no key
    When I press Send and open
    Then the command palette is closed
    And pane 1 is showing "/chat/order"

  Scenario: With chat off there is no Say, no palette row and no key; switching it back restores all three without a reload
    # SOMETHING SAID TO EACH CHAT FIRST, so each conversation is one the agent
    # can load again when chat comes back on.
    When I ask the agent "remember the order"
    And the agent is idle
    And I unfold node agent "kitchen" under its row
    And I ask the agent "remember the kitchen"
    And the agent is idle
    Given I mark the page
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    And I press "ControlOrMeta+u"
    Then the command palette is closed
    When I press the palette shortcut
    And I type "Say to a chat" into the palette
    Then the palette does not offer "Say to a chat"
    When I press "Escape"
    And I open the plugins panel
    And I switch the plugin "chat" on
    And I close the plugins panel
    And I press Say on the Chats row "order"
    Then Say to a chat is aimed at "order"
    When I press "Escape"
    And I press "ControlOrMeta+u"
    Then Say to a chat lists "kitchen, order"
    And the page has not reloaded

  Scenario: With the sidebar off the palette row and the key still open the box
    When I open the plugins panel
    And I switch the plugin "sidebar" off
    And I close the plugins panel
    And I press "ControlOrMeta+u"
    Then Say to a chat lists "kitchen, order"
    When I press "Escape"
    And I press the palette shortcut
    And I type "Say to a chat" into the palette
    And I press "Enter"
    Then Say to a chat lists "kitchen, order"

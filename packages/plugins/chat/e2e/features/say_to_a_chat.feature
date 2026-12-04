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

  Scenario: The palette row lists the awake chats and lights none of them until one is chosen
    When I press the palette shortcut
    And I type "Say to a chat" into the palette
    And I press "Enter"
    Then Say to a chat lists "kitchen, order"
    And no chat is lit in Say to a chat
    # NOTHING LIT IS NOTHING CHOSEN: Enter does nothing, and closes nothing.
    When I press "Enter"
    Then Say to a chat is not aimed
    And the command palette is open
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

  Scenario: Enter with nothing typed sends nothing and keeps the step aimed
    When I press Say on the Chats row "order"
    And I press "Enter"
    Then Say to a chat is aimed at "order"
    And the Chats row "order" no longer says Sent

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
    And the shortcuts list "Take a step's second way, where it offers one: send and open" as "⌘Enter / Ctrl+Enter"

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

  Scenario: Cmd/Ctrl + Enter with nothing typed opens the chat and sends nothing
    When I press Say on the Chats row "order"
    And I press "ControlOrMeta+Enter"
    Then the command palette is closed
    And the Chats row "order" is current
    And the Chats row "order" no longer says Sent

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

  Scenario: A chat whose agent keeps a message: the line says so, and the message waits its turn
    When I ask the agent "hold"
    Then the agent is working
    When I press Say on the Chats row "order"
    Then the line above Enter means "kept"
    When I type "after this turn" into the palette
    And I press "Enter"
    Then the chat shows my message "after this turn" as waiting
    When the agent is released
    Then the agent's answer mentions "after this turn"

  @codex
  Scenario: A chat whose agent takes a message into the running turn: the line says so
    When I open the "Codex" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent is working
    When I press Say on the Chats row "install"
    Then the line above Enter means "taken"
    And the line above Enter reads "install the cabinets is working. Your message goes into what Codex is doing now."

  @omp
  Scenario: A chat whose agent ends the running turn: the line says so, loudly, and the turn ends for the message
    When I open the "Oh My Pi" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "slow"
    Then the chat shows a running tool call
    When I press Say on the Chats row "install"
    Then the line above Enter means "ends"
    And the line above Enter is drawn so it cannot be missed
    When I type "hello" into the palette
    And I press "Enter"
    Then the chat says the turn was cancelled
    And the chat eventually shows "omp says: hello"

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

  # ── what the box reads, and what it asks for ──────────────────────────

  @wire
  Scenario: Opening the box asks the server for no conversation: it reads the one already held
    When I press Say on the Chats row "order", marking the wire first
    Then the box asked the server for no conversation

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

  Scenario: Ctrl + Enter in a row's completion list is not taken by the list or by the palette
    # The list layer answers the second way only to the palette's box, so a
    # completion list inside a row reads the key as nothing, as it did: it
    # neither takes the highlighted suggestion nor opens anything.
    When I click the title of "install"
    And I type " #ho"
    Then the completions list "#home"
    When I press "Control+Enter"
    Then the command palette is closed
    And "house.olai" holds a node titled "install the cabinets #ho"

  @phone
  Scenario: On a phone, Say on a row in the drawer opens the step, which sends and answers, and Send and open opens the chat
    When I ask the agent "ask"
    And I tap the thumb "Chats"
    And I press Say on the Chats row "order"
    Then Say to a chat is aimed at "order"
    When I press the Say choice "birch"
    Then the Say turns show "birch"
    When I type "from the phone" into the palette
    And I press the palette submit
    Then the Say turns show "from the phone"
    When I type "and open it" into the palette
    And I press Send and open
    Then the command palette is closed
    And pane 1 is showing "/chat/order"

  Scenario: With chat off there is no Say, no palette row and no key; switching it back restores all three without a reload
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
    # Switching chat off put every agent to sleep; the one whose fold is open
    # in front woke for it, and the other did not.
    Then Say to a chat lists "order"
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

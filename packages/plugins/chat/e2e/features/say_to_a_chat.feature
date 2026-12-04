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

@scratch:chat
Feature: A press on a chat goes to that chat
  A conversation is a thing a person comes back to, so a press on one opens
  the chat's own page alone, with the caret. Every plain press on a chat goes
  there in the pane in front and to nothing else.

  `Alt` + click and the row's *Open beside* ask for the other thing: the
  conversation in the pane to the right of the one with the caret. The chat's
  name on its own page goes to the subject in this pane on every width, and
  Back returns to the chat.

  Scenario: A press on a node's chat opens its own page alone
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And there are 1 panes
    When I press the Chats row "install"
    Then there are 1 panes
    And pane 0 is showing "/chat/install"
    And pane 0 is focused
    And the chat page conversation is ready
    And the Chats row "install" is current
    # ...AND A SECOND PRESS OPENS NO SECOND PAGE.
    When I press the Chats row "install"
    Then there are 1 panes
    And pane 0 is showing "/chat/install"
    And pane 0 is focused
    And there should be no page errors

  Scenario: A press on a note's chat opens its own page alone
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 0 is focused
    And the chat page conversation is ready
    When I press the Chats row "plan-chat"
    Then there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 0 is focused
    And there should be no page errors

  Scenario: A second press on a node's chat keeps its own page
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I press the Chats row "install"
    Then there are 1 panes
    And pane 0 is focused
    And the chat page conversation is ready
    When I press the Chats row "install"
    Then there are 1 panes
    And pane 0 is showing "/chat/install"
    And pane 0 is focused
    And there should be no page errors

  Scenario: Alt on a Chats row opens the conversation in a pane to the right
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I open the address "/chats"
    When I alt-click the Chats row "order"
    Then there are 2 panes
    And pane 0 is showing "/chats"
    And pane 1 is showing "/chat/order"
    And pane 1 is focused
    And the chat page conversation is ready
    And there should be no page errors

  # THE OTHER PRESS: the conversation beside what is open — the reader's own
  # column arrangement, with the chat added to it. `Alt` + click and *Open
  # beside* in the row's `•••` are one verb, and the second of them reuses the
  # column the first one made rather than growing a third.
  Scenario: Alt and Open beside put the conversation in the pane to the right
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I narrow the window
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    # THE CONVERSATION ALREADY BESIDE THE OUTLINE: the Chats list is the column
    # beside a chat page, and the outline's pane stays where it is.
    And I open the chat beside the fold on "install"
    Then there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    # PRESSED AGAIN IT OPENS NOTHING: the pane that has it is focused.
    When I focus pane 0
    Then pane 0 is focused
    When I alt-click the Chats row "install"
    Then there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    # ...AND THE `•••` ENTRY IS THE SAME VERB, which is why the other chat
    # lands in the column the first one is in rather than in one of its own.
    When I focus pane 0
    And I open the Chats menu of "order"
    And I choose "Open beside" from the Chats menu
    Then there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/chat/order"
    And pane 1 is focused
    And the chat page conversation is ready
    And there should be no page errors

  # THE CHAT'S NAME GOES TO ITS SUBJECT IN THIS PANE ON EVERY WIDTH, AND BACK
  # RETURNS TO THE CHAT.
  Scenario: The chat's name goes to its subject, and Back returns to the chat
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I open the address "/chat/install"
    Then there are 1 panes
    And the chat page conversation is ready
    And the chat's name offers to open "install the cabinets"
    When I press the chat's name on its page
    Then there are 1 panes
    And pane 0 is showing "/zoom/#install"
    And pane 0 is focused
    And the zoomed node is "install"
    When I go back
    Then there are 1 panes
    And pane 0 is showing "/chat/install"
    And the chat page conversation is ready
    And there should be no page errors

  # EVERY DOOR ANSWERS THE SAME WAY. The palette's agent rows reach a chat
  # from a page that knows nothing about it, and what they open is the chat's
  # own page alone, as a Chats press does.
  Scenario: The palette's agent row lands on the chat's own page
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the outline "yard.olai"
    Then there are 1 panes
    When I press the palette shortcut
    And I type "Agents" into the palette
    And I pick the Agents palette row "install"
    Then there are 1 panes
    And pane 0 is showing "/chat/install"
    And pane 0 is focused
    And the chat page conversation is ready
    And there should be no page errors

  # THE SAME VERB, reached without a pointer. Focus the row's `•••`, press
  # Enter: the menu opens with the caret on its first entry, and Enter again
  # runs it. One key per step, and no `Home` in between.
  Scenario: The Chats menu opens from the keyboard, and Enter at once runs the first entry
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I focus pane 0
    And I open the Chats menu of "order" with the keyboard
    Then the Chats menu's "Open beside" has the caret
    When I press "Enter"
    Then there are 2 panes
    And pane 1 is showing "/chat/order"
    And pane 1 is focused
    And there should be no page errors

  Scenario: The Chats menu opened with the mouse leaves the caret on the panel
    When I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I open the Chats menu of "install"
    Then no entry of the Chats menu has the caret
    When I press "Escape"
    And there should be no page errors

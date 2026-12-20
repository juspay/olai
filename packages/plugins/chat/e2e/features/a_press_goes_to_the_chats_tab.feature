@scratch:chat
Feature: A press on a chat goes to that chat's own tab
  A conversation is a thing a person comes back to, so it gets a tab of its
  own — a DESK: the thing the chat is about on the left, the conversation on
  the right with the caret. Every plain press on a chat goes to that desk and
  to nothing else: a pane of the tab in front already showing it is focused,
  a tab elsewhere holding it comes forward with nothing mounted again, and
  only where no tab holds it at all does one open.

  `Alt` + click and the row's *Open beside* ask for the other thing: the
  conversation in the pane to the right of the one with the caret, in the tab
  that is already in front. The chat's name on its own page is the same verb
  read from the chat's side — the item into this pane, the conversation to
  its right — and it says so once both are on screen.

  A reload draws the tabs of awake chats before anybody presses them; a tab
  holding no awake chat stays an address until it is pressed.

  Scenario: A press on a node's chat opens one tab holding the node and the conversation
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    Then there is 1 tab
    And there are 1 panes
    # THE DESK: the node's own page, and its conversation beside it.
    When I press the Chats row "install"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And the chat page conversation is ready
    And the Chats row "install" is current
    # ...AND A SECOND PRESS OPENS NO SECOND DESK. A chat has one tab, and a
    # press that opened another one each time would grow a tab a press.
    When I press the Chats row "install"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And there should be no page errors

  # THE SAME DESK FOR A NOTE, whose subject is the note's own page rather than
  # a zoom — the pair is composed from what the chat is ABOUT, and a note and
  # a node are the two things that can be about anything.
  Scenario: A press on a note's chat opens one tab holding the note and the conversation
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When I ask about this page "when do the cabinets land"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    # A TAB WITH NO PANE OF THIS CONVERSATION IN IT, which is where a press
    # has a desk to open.
    When I open the outline "house.olai"
    Then there is 1 tab
    And there are 1 panes
    When I press the Chats row "plan-chat"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    And pane 1 is focused
    And the chat page conversation is ready
    When I press the Chats row "plan-chat"
    Then there are 2 tabs
    And there are 2 panes
    And pane 1 is showing "/chat/notes/plan.md"
    And pane 1 is focused
    And there should be no page errors

  # A TAB THAT IS NOT IN FRONT IS STILL THIS CHAT'S TAB. The press brings it
  # forward and opens nothing — and the conversation that comes back is the
  # one that was there: the same element, never mounted, fetched or drawn
  # again.
  Scenario: A press on a chat whose tab is behind brings that tab forward
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I press the Chats row "install"
    Then there are 2 tabs
    And tab 1 is in front
    And pane 1 is showing "/chat/install"
    And the chat page conversation is ready
    And I remember pane 1 as "the install conversation"
    When I press the Chats row "order"
    Then there are 3 tabs
    And tab 2 is in front
    And pane 1 is showing "/chat/order"
    And the chat page conversation is ready
    # THE PRESS FINDS THE DESK IT ALREADY HAS: three tabs before, three after.
    When I press the Chats row "install"
    Then there are 3 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And pane 1 is still "the install conversation"
    And there should be no page errors

  # ...AND A CHAT IN A PANE OF THE TAB IN FRONT IS NOT SOMEWHERE ELSE. The
  # press is a focus: no tab opens, no pane opens, and the caret lands on the
  # column the conversation is already in.
  Scenario: A press on a chat in the tab in front focuses its pane
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I press the Chats row "install"
    Then there are 2 tabs
    And there are 2 panes
    And pane 1 is focused
    And the chat page conversation is ready
    When I focus pane 0
    Then pane 0 is focused
    When I press the Chats row "install"
    Then there are 2 tabs
    And there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And there should be no page errors

  # THE OTHER PRESS: the conversation beside what is open, in the tab that is
  # already in front — the reader's own column arrangement, with the chat
  # added to it. `Alt` + click and *Open beside* in the row's `•••` are one
  # verb, and the second of them reuses the column the first one made rather
  # than growing a third.
  Scenario: Alt and Open beside put the conversation in the pane to the right
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I alt-click the Chats row "install"
    Then there is 1 tab
    And there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And the chat page conversation is ready
    # PRESSED AGAIN IT OPENS NOTHING: the pane that has it is focused.
    When I focus pane 0
    Then pane 0 is focused
    When I alt-click the Chats row "install"
    Then there is 1 tab
    And there are 2 panes
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    # ...AND THE `•••` ENTRY IS THE SAME VERB, which is why the other chat
    # lands in the column the first one is in rather than in one of its own.
    When I focus pane 0
    And I open the Chats menu of "order"
    And I choose "Open beside" from the Chats menu
    Then there is 1 tab
    And there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/chat/order"
    And pane 1 is focused
    And the chat page conversation is ready
    And there should be no page errors

  # THE CHAT'S NAME IS THE DOOR BACK TO WHAT IT IS ABOUT: the item into this
  # pane, the conversation into a new one on its right. A chat page reached by
  # its address alone is the case that has somewhere to open — and once both
  # are on screen the name stops offering and says so.
  Scenario: The chat's name opens its subject on the left of the conversation
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I open the address "/chat/install"
    Then there are 1 panes
    And the chat page conversation is ready
    And the chat's name offers to open "install the cabinets" beside
    When I press the chat's name on its page
    Then there is 1 tab
    And there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And the chat's name says "install the cabinets" is shown beside
    And there should be no page errors

  # AFTER A RELOAD THE DESKS ARE ALREADY DRAWN. A restored tab is an address
  # until it is first shown, which makes the first press on it the slow one —
  # so a tab whose page is an awake chat is drawn hidden before anybody
  # presses it. A tab holding no awake chat is not: the outline costs nothing
  # until it is asked for.
  Scenario: After a reload the tabs of awake chats are drawn, and the others are not
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I press the Chats row "install"
    And I press the Chats row "order"
    Then there are 3 tabs
    And tab 2 is in front
    When I reload the page
    Then there are 3 tabs
    And the tabs drawn ahead and laid out with their conversations number 1
    # THE DESK IN FRONT AND THE DESK BEHIND IT, and nothing else: the outline
    # tab is still an address.
    And there are 2 live lanes
    And there is 1 tab drawn out of sight
    When I press tab 0
    Then there are 3 live lanes
    And there are 2 tabs drawn out of sight
    And pane 0 is showing "/house.olai"
    And there should be no page errors

  # EVERY DOOR ANSWERS THE SAME WAY. The palette's agent rows reach a chat
  # from a page that knows nothing about it, and what they open is the desk a
  # Chats press opens.
  Scenario: The palette's agent row lands on the same desk
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the outline "yard.olai"
    Then there is 1 tab
    When I press the palette shortcut
    And I type "Agents" into the palette
    And I pick the Agents palette row "install"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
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

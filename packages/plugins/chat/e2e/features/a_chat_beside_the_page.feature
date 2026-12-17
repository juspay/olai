@scratch:chat
Feature: A chat opens in the pane beside what it is about
  A conversation has an address now, so it can be a PANE: the thing on the
  left, the agent talking about it on the right. *Open beside ›* is that
  gesture wherever the thing itself is drawn — a row's fold, a node's page,
  the line at the top of a note — and it never takes away the page it was
  pressed on.

  Two promises come with it. A conversation is drawn ONCE: while a pane has
  it, every other place that would draw it says *Shown beside* in one line and
  goes there instead. And a link pressed INSIDE a chat pane opens in the other
  pane — the one to its left, or one opened to its right — because a press on
  a path an agent wrote must not swallow the conversation that wrote it.
  `Alt` keeps its own meaning.

  Scenario: Open beside on a row's fold puts the conversation in the pane to the right
    Given I open the outline "house.olai"
    When I narrow the window
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the chat beside the fold on "install"
    Then there are 2 panes
    # THE ROW'S PANE IS UNTOUCHED: the reader was reading that outline.
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And the chat page conversation is ready
    # ...and the fold it came out of is one line now.
    And the chat about "install" says it is shown beside
    And the conversation is drawn once
    When I focus pane 0
    And I press Shown beside about "install"
    Then pane 1 is focused
    And there are 2 panes
    And there should be no page errors

  # THE OTHER PRESS ON A CHATS ROW: `Alt` + click, which puts the conversation
  # in the pane to the right of the focused one instead of going to the chat's
  # own tab. Pressed where a pane of this tab ALREADY has the conversation it
  # opens nothing — it goes to that pane, its own included — rather than
  # opening a second column with the same address, which would leave two panes
  # each pointing at the other and the conversation drawn in neither.
  Scenario: Alt-clicking a Chats row whose chat is already drawn opens no second pane
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    # THE PLAIN PRESS FIRST: the chat's own page alone, with the caret.
    When I press the Chats row "plan-chat"
    Then there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 0 is focused
    And the chat page conversation is ready
    # ...AND ALT FROM THE SAME PANE goes to the pane that has it.
    When I alt-click the Chats row "plan-chat"
    Then there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 0 is focused
    And the conversation is drawn once
    And the chat page conversation is ready
    And there should be no page errors

  # THE LAYOUT IS THE ADDRESS, so the split is a thing a reload, a new tab and
  # a pasted link all restore.
  Scenario: A reload restores the split and the conversation in it
    Given I open the outline "house.olai"
    When I narrow the window
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the chat beside the fold on "install"
    Then pane 1 is showing "/chat/install"
    When I reload the page
    Then there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And the chat page conversation is ready
    And there should be no page errors

  # ALT ON A LINK IN A CHAT PANE: the conversation stays in its pane and the
  # thing it names opens to its right.
  Scenario: Alt on a link in a chat pane opens it in the pane beside it, and the conversation stays
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And I mark the page
    When I ask the agent "links"
    Then the agent's answer mentions "the cabinets note"
    When I alt-click the link "the cabinets note" in the agent's answer
    Then there are 2 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 1 is showing "/notes/cabinets.md"
    And pane 1 is focused
    And the chat page conversation is ready
    And the page has not reloaded
    And there should be no page errors

  Scenario: A plain link in a chat page goes in place
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And I mark the page
    When I ask the agent "links"
    Then the agent's answer mentions "the cabinets note"
    When I follow the link "the cabinets note" in the agent's answer
    Then there are 1 panes
    And pane 0 is showing "/notes/cabinets.md"
    And there should be no page errors

  # WITH NOTHING ON ITS LEFT a chat opens the column itself — once, and then
  # keeps using it. A conversation reached by its own address is such a chat:
  # one pane, and no note beside it.
  Scenario: A chat alone opens its links in a pane of its own
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    When I ask the agent "links"
    Then the agent's answer mentions "the cabinets note"
    When I alt-click the link "the cabinets note" in the agent's answer
    Then there are 2 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 1 is showing "/notes/cabinets.md"
    And pane 1 is focused
    When I alt-click the link "the order row" in the agent's answer
    Then there are 2 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And the unified destination row "order" is selected in pane 1
    And the chat page conversation is ready
    And there should be no page errors

  # A WIKILINK in an answer is looked up by name across the directory, the
  # way a note's is: the answer was written in no file, so a name is all it
  # has. One that finds nothing is marked, as a dead link in a note is.
  Scenario: A wikilink in an answer opens the note its name finds
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    And I ask the agent "wikilinks"
    Then the agent's answer mentions "the cabinets by name"
    And the rendered link to "nowhere" is marked dead
    When I alt-click the link "the cabinets by name" in the agent's answer
    Then there are 2 panes
    # THE PANE BESIDE THE CONVERSATION: the chat stays where it is, alone in
    # its pane, and the link opens the note to its right.
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 1 is showing "/notes/cabinets.md"
    And pane 1 is focused
    And there should be no page errors

  # A PANE DRAGGED SHUT IS STILL A PANE: it keeps its page and shows a rail
  # with its name on it. *Shown beside* points at exactly that column, so the
  # press has to OPEN it — a press that only moved the caret into a shut
  # column was a press that did nothing a person could see.
  Scenario: Shown beside opens a pane that was dragged shut, and then focuses it
    Given I open the outline "house.olai"
    When I narrow the window
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the chat beside the fold on "install"
    Then there are 2 panes
    And pane 1 is showing "/chat/install"
    When I collapse pane 1 by dragging its divider
    Then a pane rail is shown for pane 1
    When I focus pane 0
    And I press Shown beside about "install"
    Then no pane rail is shown
    And pane 1 is focused
    And pane 1 is showing "/chat/install"
    And the chat page conversation is ready
    And there should be no page errors

  # THE OTHER TWO PLACES A CONVERSATION USED TO BE DRAWN, each saying where it
  # went.
  Scenario: The note under a chat pane says the conversation is beside it
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the document "notes/plan.md"
    When I open the chat beside from the line
    Then there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    And the line says the chat is shown beside
    And the conversation is drawn once
    When I focus pane 0
    And I open the chat beside from the line
    Then pane 1 is focused
    And there should be no page errors

  Scenario: A node's page under a chat pane says the conversation is beside it
    Given I open the outline "house.olai"
    When I narrow the window
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I open the node "install"
    And I open the chat beside from the agent line
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And the chat about "install" says it is shown beside
    And the conversation is drawn once
    And there should be no page errors

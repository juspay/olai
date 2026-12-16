@scratch:chat
Feature: The Chats list is the first thing in the column
  **Chats** is one section of the sidebar and it stands above Files:
  a person running several conversations goes between them from there, so it is
  where their eye starts rather than something under the files. It draws every
  chat holding a seat — working, needing you, waking, idle, or stopped — in the
  order of the names its rows show, and a chat that starts working or starts
  waiting never moves: the state is the row's dot and its right-hand words,
  never its place. Everything else is folded under one **Asleep** line, which
  is shut at rest and remembered for this browser.

  Beside the heading a count says how many chats are waiting on an answer. A
  press on it goes to the next of them after the one in front, in the list's
  order, wrapping; `Cmd`/`Ctrl` + `J` and a palette row do the same, and the
  key works while somebody is typing. With the column folded to its strip of
  icons each seated chat keeps a mark there; on a phone the list is in the
  drawer, one tap from the thumb bar.

  A plain press on any of them goes to that chat's desk: the tab holding its
  page if there is one, and otherwise a new tab with the chat's subject on the
  left and the conversation on its right. Where no strip draws tabs — a phone,
  the tabs row off — that same pair opens in place.

  # ── the list, and what never moves it ────────────────────────────────

  Scenario: Chats leads the column, holds every seated chat, and a standing never moves a row
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    # WHERE IT STANDS: first of the sections, above the things a person keeps.
    Then the sidebar reads, top to bottom:
      | Chats  |
      | Files  |
    # ...AND WHAT IS ON IT: all three, by the NAME each row shows — *install
    # the cabinets*, *order the new cabinets*, *pick the hinges* — rather than
    # by the order they were started in, which is the order above.
    And Chats lists "install order hinges"
    # ONE STARTS WORKING AND ONE STARTS WAITING, which under a sort by standing
    # or by speech is three rows moving under the pointer.
    When I use the fold on node "install"
    And I ask the agent "hold"
    Then the agent "install" stands "working"
    When I use the fold on node "hinges"
    And I ask the agent "ask"
    Then the chat shows a question
    And the agent "hinges" stands "needs-you"
    # THE CLAIM: the same three rows, in the same order.
    And Chats lists "install order hinges"
    When the agent is released
    Then there should be no page errors

  # ── what each standing says on its own row ───────────────────────────

  Scenario: A working row counts its time and a waiting row counts its questions
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent "install" stands "working"
    # NOT MERELY THAT SOMETHING IS DRAWN THERE: the words are a duration.
    And the Chats row "install" counts how long it has been working
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    And the agent "hinges" stands "needs-you"
    And the Chats row "hinges" has 1 waiting questions
    # ...and the same number beside the heading, which is the column's alarm.
    And the Chats count reads "1 needs you"
    When the agent is released
    Then there should be no page errors

  Scenario: An idle row says how long ago it spoke, and an unread one is bold
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "the order is placed"
    Then the agent has answered "the order is placed" exactly once
    And the agent "order" stands "idle"
    # THE AGE OF ITS LAST LINE, which is what an idle chat has to say.
    And the Chats row "order" says "just now"
    # ...AND AN ANSWER THAT LANDS WHILE NOBODY IS LOOKING is drawn bold. The
    # attribute is the fact; the WEIGHT is the thing a reader sees, and a
    # stylesheet that stopped drawing it would leave the attribute green.
    When I ask the agent "hold"
    And I close the agent fold
    And the agent is released
    Then the Chats row "order" is unread
    And the Chats row "order" is drawn bold
    And there should be no page errors

  Scenario: A stopped chat reads Not running, keeps its seat, and is not counted
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "crash"
    Then the agent "order" stands "gone"
    And the Chats row "order" says "Not running"
    # A DEAD PROCESS IS NOT QUIET: the scheduler still has a scope for it, so
    # the row is still on the seated list rather than folded away with the
    # sleeping ones.
    And Chats lists "order"
    And the Chats list draws no Asleep fold
    # ...AND IT ASKS NOTHING. A chat that is not running cannot be waiting on
    # an answer, so the count beside the heading is not drawn at all.
    And the Chats count is not drawn
    And there should be no page errors

  # ── the Asleep line ──────────────────────────────────────────────────

  Scenario: Asleep is folded at rest, opens on a press, and is remembered across a reload
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    Then Chats lists "install hinges"
    And the Chats list draws no Asleep fold
    When I open the Chats menu of "hinges"
    And I choose "Put to sleep" from the Chats menu
    # IT LEAVES THE SEATED GROUP and becomes a count under one line.
    Then Chats lists "install"
    And the Asleep fold is folded over 1 chat
    When I press the Asleep fold
    Then the Asleep fold is open over 1 chat
    And Chats lists "install hinges"
    And the agent "hinges" stands "asleep"
    # UNFOLDED ONCE, IT STAYS UNFOLDED — the preference is this browser's, so
    # a reload is where it is proved rather than a redraw.
    When I reload the page
    Then the Asleep fold is open over 1 chat
    And Chats lists "install hinges"
    # ...AND FOLDED BACK, IT STAYS FOLDED.
    When I press the Asleep fold
    Then the Asleep fold is folded over 1 chat
    When I reload the page
    Then the Asleep fold is folded over 1 chat
    And Chats lists "install"
    And there should be no page errors

  Scenario: A chat put to sleep leaves the seated group, and waking it rejoins
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "the hinges are brass"
    Then the agent has answered "the hinges are brass" exactly once
    And Chats lists "install hinges"
    # THE CONVERSATION IS PUT AWAY FIRST, which is where a person is when they
    # hand a seat back: looking at the column, not at the chat.
    When I close the agent fold
    And I open the Chats menu of "hinges"
    And I choose "Put to sleep" from the Chats menu
    Then Chats lists "install"
    And the Asleep fold is folded over 1 chat
    When I press the Asleep fold
    Then the agent "hinges" stands "asleep"
    # A SEAT IS A PROCESS, so what puts the row back among the seated ones is
    # opening the conversation again, in the same tab that put it to sleep —
    # and then it is in its place by name, with nothing left to fold.
    When I press the Chats row "hinges"
    Then the chat page conversation is ready
    And the agent "hinges" stands "idle"
    And Chats lists "install hinges"
    And the Chats list draws no Asleep fold
    And there should be no page errors

  # ── the way to the chat that is waiting ──────────────────────────────

  Scenario: The count goes to the next chat that needs you, in list order, wrapping
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    And Chats lists "install hinges"
    And the Chats count reads "2 need you"
    # NOTHING THAT IS LISTED IS IN FRONT — this outline holds neither of them
    # — so the press takes the first that is waiting, in the list's order.
    When I open the outline "yard.olai"
    And I press the Chats count
    Then the Chats row "install" is current
    When I press the Chats count
    Then the Chats row "hinges" is current
    # ...AND IT WRAPS, which is what makes it a walk rather than a jump.
    When I press the Chats count
    Then the Chats row "install" is current
    And there should be no page errors

  Scenario: The key does the same, and does it while somebody is typing in a row
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    And Chats lists "install hinges"
    When I open the outline "yard.olai"
    And I press "ControlOrMeta+j"
    Then the Chats row "install" is current
    When I press "ControlOrMeta+j"
    Then the Chats row "hinges" is current
    # WHILE TYPING, which is the half most chords give up: a person who is
    # writing a row is exactly the person an agent interrupts.
    When I press tab 0
    And I click the title of "gate"
    And I press "ControlOrMeta+j"
    Then the Chats row "install" is current
    # ...AND THE ROW KEEPS ITS WORDS: the key went to a chat rather than into
    # the line somebody was writing, which is read where they would read it —
    # the box they are still typing in, back on its own tab.
    When I press tab 0
    Then the open row reads "oil the gate hinge"
    And there should be no page errors

  Scenario: The palette offers the same walk in words
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    When I press the palette shortcut
    And I type "next chat that needs you" into the palette
    And I press the palette row "chat-next-needing"
    Then the Chats row "install" is current
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And there should be no page errors

  Scenario: With nobody waiting the count is not drawn and the key does nothing
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "the cabinets are in"
    Then the agent has answered "the cabinets are in" exactly once
    And Chats lists "install"
    And the Chats count is not drawn
    # THE KEY IS A COMMAND THAT IS ALWAYS THERE, so this is the case it has to
    # answer by doing nothing at all: the same page, in the same one tab.
    When I press "ControlOrMeta+j"
    Then there are 1 panes
    And pane 0 is showing "/house.olai"
    And there is 1 tab
    And there should be no page errors

  # ── the same list, one column narrower ───────────────────────────────

  Scenario: The folded column keeps one mark per seated chat, and a press on one is a press on its row
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent "install" stands "working"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    Then Chats lists "install hinges"
    When I collapse the sidebar
    Then the sidebar rail is showing
    # THE LIST'S OWN ORDER, with each mark's standing in the name a reader
    # hears — *pick the hinges, Idle* — rather than only in the dot's colour.
    And the Chats strip holds "install hinges"
    And the Chats strip mark "install" stands "working"
    And the Chats strip mark "hinges" stands "idle"
    And the Chats strip mark "hinges" is named "pick the hinges"
    # A PRESS IS THE ROW'S PRESS: the chat's desk, which here is a new tab
    # holding the node on the left and the conversation on its right.
    When I press the Chats strip mark "hinges"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/zoom/#hinges"
    And pane 1 is showing "/chat/hinges"
    And pane 1 is focused
    When the agent is released
    Then there should be no page errors

  # ── every way of opening a row lands on the same pair ────────────────
  #
  # A row is a link, and a link has gestures a press handler never sees: the
  # menu the right button opens, `Ctrl`/`Cmd` + click, the middle button. Each
  # of them is the browser following the row's href, so the href must spell
  # the PAIR the plain press opens. A row whose href were the conversation
  # alone would leave a tab with no subject beside it, and every later press
  # would bring that lone tab forward.

  Scenario: Open in new tab on a row opens the subject beside the conversation
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    Then there is 1 tab
    When I open the link menu of the Chats row "hinges"
    And I choose "Open in new tab" from the Chats row's link menu
    Then there are 2 tabs
    # BEHIND, as that entry always opens: the outline is still in front.
    And tab 0 is in front
    # ...AND WHAT IS IN IT is the desk a plain press opens, both panes.
    When I press tab 1
    Then there are 2 panes
    And pane 0 is showing "/zoom/#hinges"
    And pane 1 is showing "/chat/hinges"
    And there should be no page errors

  Scenario: A modifier click and a middle click open the same pair in a browser tab
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    When I meta-click the Chats row "hinges" into a browser tab
    Then the browser tab it opened shows "/zoom/#hinges" beside "/chat/hinges"
    When I middle-click the Chats row "hinges" into a browser tab
    Then the browser tab it opened shows "/zoom/#hinges" beside "/chat/hinges"
    And there should be no page errors

  # ── the phone ────────────────────────────────────────────────────────

  @phone
  Scenario: On a phone the list is in the drawer and a press opens the pair in place
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    # The fold puts the caret in its box, and a thumb typing has no bar of
    # buttons under the keyboard: it goes down before the bar is reached for.
    And I put the keyboard down
    # THE THUMB IS THE DOOR: it opens the drawer and puts the caret on the list
    # rather than leaving somebody to find it.
    When I tap the thumb "Chats"
    Then the caret is on Chats, in view
    And Chats lists "install"
    # NO STRIP DRAWS TABS HERE, so the pair opens in place — as a strip of pane
    # tabs over one screen rather than as a second olai tab.
    When I press the Chats row "install"
    Then there is no tab strip
    # ONE PANE AT A TIME ON THIS SCREEN, so the pair is two pane tabs over the
    # one that is shown — and the one shown is the conversation.
    And the pane tabs are shown
    And there are 2 pane tabs
    And there are 1 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And there should be no page errors

  # ── with a row switched off ──────────────────────────────────────────

  Scenario: With the tabs row off a press opens the pair in place
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I open the plugins panel
    And I switch the plugin "tabs" off
    And I close the plugins panel
    Then there is no tab strip
    When I press the Chats row "install"
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And there should be no page errors

  Scenario: With the column off the key still goes to the chat that needs you
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    When I open the plugins panel
    And I switch the plugin "sidebar" off
    And I close the plugins panel
    # THE KEY IS A COMMAND, NOT A FACE: the list it walks is the roster, and
    # the roster is chat's whether or not anything draws it.
    Then the Chats list is absent
    When I press "ControlOrMeta+j"
    Then there are 2 panes
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And there should be no page errors

  Scenario: With chat off there is no list, no marks on the strip, and nothing for the key to do
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I mark the page
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    And Chats lists "install"
    And the Chats count reads "1 needs you"
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the Chats list is absent
    When I collapse the sidebar
    Then the sidebar rail is showing
    And the Chats strip holds no chats
    When I press "ControlOrMeta+j"
    Then there are 1 panes
    And pane 0 is showing "/house.olai"
    And the page has not reloaded
    And there should be no page errors

  Scenario: ... and switching chat back on brings the list, the strip and the key back
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I mark the page
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "the cabinets are in"
    Then the agent has answered "the cabinets are in" exactly once
    When I open the plugins panel
    And I switch the plugin "chat" off
    Then the Chats list is absent
    When I switch the plugin "chat" on
    And I close the plugins panel
    # THE LIST IS BACK, with its row still holding a seat: the row's fiber
    # left and came back, and the chats are the serve's own account rather
    # than this tab's.
    Then Chats lists "install"
    And the Chats list draws no Asleep fold
    # ...AND THE STRIP, which is the same list one column narrower.
    When I collapse the sidebar
    Then the Chats strip holds "install"
    # ...AND THE KEY, which is a command rather than a face: it went with the
    # row and it is registered again, which is what its palette row being
    # there to press says. Nothing is waiting, so pressing it does nothing —
    # and the page it did nothing to is the one that was in front.
    When I expand the sidebar from the rail
    And I press the palette shortcut
    And I type "next chat that needs you" into the palette
    And I press the palette row "chat-next-needing"
    Then there are 1 panes
    And pane 0 is showing "/house.olai"
    And the page has not reloaded
    And there should be no page errors

  # ── a key olai stopped reading ───────────────────────────────────────

  Scenario: A note still carrying chat-opens opens like any other chat, and keeps the line
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat", keeping its "chat-opens: beside" line
    And I open the outline "house.olai"
    # THE SWITCH IS GONE AND SO IS THE READING: every chat opens the same way
    # now, which for a note is its page on the left and the conversation on
    # the right, in a tab of their own.
    When I press the Chats row "plan-chat"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    And pane 1 is focused
    # ...AND THE LINE IS LEFT EXACTLY WHERE IT WAS. Nothing reads this key and
    # nothing writes it, so a file carrying one comes through untouched.
    And the file "notes/plan.md" still carries the line "chat-opens: beside"
    And there should be no page errors

@scratch:chat
Feature: The Chats list is the first thing in the column
  **Chats** is the list beside a chat's page and the page at `/chats`: every
  chat holding a seat, grouped **Needs you**, **Working** and **Idle**, in that
  order, and by the name each row shows inside a group. Each group has a
  heading with its count, and a group holding no chat draws no heading. A row
  says how its chat stands and what its agent last said under its name, and an
  outline row names its file beside its name. Everything else is folded under
  one **Asleep** line, which is shut at rest and remembered for this browser.

  Beside the heading a count says how many chats are waiting on an answer. A
  press on it goes to the next of them after the one in front, in the list's
  order, wrapping; `Cmd`/`Ctrl` + `J` and a palette row do the same, and the
  key works while somebody is typing.

  A plain press on any of them goes to that chat's own page, in place: the
  conversation alone, in the pane with the caret.

  # ── the list, grouped by state ───────────────────────────────────────

  Scenario: Chats holds every seated chat, grouped by standing, by name inside a group
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    # WHAT IS ON IT: all three in the Idle group, by the NAME each row shows —
    # *install the cabinets*, *order the new cabinets*, *pick the hinges* —
    # rather than by the order they were started in, which is the order above.
    Then Chats lists "install order hinges"
    When I go back
    # ONE STARTS WORKING AND ONE STARTS WAITING: each moves to its group.
    When I unfold node agent "install"
    And I ask the agent "hold"
    Then the agent "install" stands "working"
    When I unfold node agent "hinges"
    And I ask the agent "ask"
    Then the chat shows a question
    And the agent "hinges" stands "needs-you"
    # THE CLAIM: Needs you first, then Working, then Idle.
    And Chats lists "hinges install order"
    When the agent is released
    Then there should be no page errors

  Scenario: Each group has a heading with its count, and an empty group has none
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent "install" stands "working"
    When I open the "claude" agent on node "order"
    And the node agent's fold is ready
    # WORKING AND IDLE, with nobody waiting: no Needs you heading is drawn.
    Then the Chats groups read "Working 1, Idle 1"
    When I go back
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    And the Chats groups read "Needs you 1, Working 1, Idle 1"
    And Chats lists "hinges install order"
    When I open the Chats menu of "order"
    And I choose "Put to sleep" from the Chats menu
    # IDLE IS EMPTY NOW, so its heading is not drawn.
    Then the Chats groups read "Needs you 1, Working 1"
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
    When I go back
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
    When I go back
    # ...AND AN ANSWER THAT LANDS WHILE NOBODY IS LOOKING is drawn bold. The
    # attribute is the fact; the WEIGHT is the thing a reader sees, and a
    # stylesheet that stopped drawing it would leave the attribute green.
    When I ask the agent "hold"
    And I close the agent fold
    And the agent is released
    Then the Chats row "order" is unread
    And the Chats row "order" is drawn bold
    And there should be no page errors

  Scenario: A row shows the last thing its agent said under its name and its file beside it
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "the cabinets are in"
    Then the agent has answered "the cabinets are in" exactly once
    And the Chats row "install" shows the last thing it said "you said: the cabinets are in"
    And the Chats row "install" names its file "house"
    And there should be no page errors

  Scenario: A starting chat sits under Working and reads Starting instead of an age
    Given the harness keeps distinct sessions on disk
    And I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When the next agent boot will hang
    And I start a fresh session
    Then the fresh start's own open is held
    And the agent "install" stands "waking"
    And Chats lists "install"
    And the Chats groups read "Working 1"
    And the Chats row "install" says "Starting…"
    And the Chats row "install" shows no age
    When the agent is released
    Then the agent "install" stands "idle"
    And the Chats groups read "Idle 1"
    And there should be no page errors

  Scenario: In a narrow column the name wins its width and drops a file that repeats it
    Given the harness keeps distinct sessions on disk
    And I rewrite "Garden.olai" as:
      """
      {"id":"garden-long","ord":"a0","title":"Gardening the whole raised vegetable bed"}
      {"id":"garden-same","parent":"garden-long","ord":"a0","title":"Garden"}
      """
    And I rewrite "Conservatory seed order.olai" as:
      """
      {"id":"seed-list","ord":"a0","title":"Seed list"}
      """
    And I open the outline "Garden.olai"
    When I open the "claude" agent on node "garden-long"
    And the node agent's fold is ready
    And I open the "claude" agent on node "garden-same"
    And the node agent's fold is ready
    When I open the outline "Conservatory seed order.olai"
    And I open the "claude" agent on node "seed-list"
    And the node agent's fold is ready
    When the window is 900 by 900
    And I open the address "/chat/garden-same"
    Then the Chats row "garden-long" gives its width to its name before its file
    And the Chats row "seed-list" keeps its name whole beside its file cut to fit
    And the Chats row "garden-same" draws no file name beside its name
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
    When I go back
    # THE CONVERSATION IS PUT AWAY FIRST, which is where a person is when they
    # hand a seat back: looking at the list, not at the chat.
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
    # NEEDS YOU IS BY NAME: *install the cabinets* stands before *pick the hinges*.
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
    When I go back
    And I go back
    And I click the title of "gate"
    And I press "ControlOrMeta+j"
    Then the Chats row "install" is current
    # ...AND THE ROW KEEPS ITS WORDS: the key went to a chat rather than into
    # the line somebody was writing, which is read where they would read it —
    # the row itself, where Back puts the reader again.
    When I go back
    Then the row "gate" still reads "oil the gate hinge"
    And there should be no page errors

  Scenario: Cmd+J goes to the next chat that needs you in the list's order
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
    # NEEDS YOU IS BY NAME: *install the cabinets* stands before *pick the hinges*.
    And Chats lists "install hinges"
    When I open the outline "yard.olai"
    And I press "ControlOrMeta+j"
    Then the Chats row "install" is current
    When I press "ControlOrMeta+j"
    Then the Chats row "hinges" is current
    When I press "ControlOrMeta+j"
    Then the Chats row "install" is current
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
    And there are 1 panes
    And pane 0 is showing "/chat/install"
    And pane 0 is focused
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
    When I go back
    # THE KEY IS A COMMAND THAT IS ALWAYS THERE, so this is the case it has to
    # answer by doing nothing at all: the same page, in the same one pane.
    When I press "ControlOrMeta+j"
    Then there are 1 panes
    And pane 0 is showing "/house.olai"
    And there should be no page errors

  # ── every way of opening a row lands on the same page ────────────────
  #
  # A row is a link, and a link has gestures a press handler never sees:
  # `Ctrl`/`Cmd` + click and the middle button. Each of them is the browser
  # following the row's href, so the href must spell the chat's own page the
  # plain press opens.

  Scenario: A modifier click and a middle click open the chat's own page in a browser tab
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    When I meta-click the Chats row "hinges" into a browser tab
    Then the browser tab it opened shows "/chat/hinges"
    When I middle-click the Chats row "hinges" into a browser tab
    Then the browser tab it opened shows "/chat/hinges"
    And there should be no page errors

  # ── the phone ────────────────────────────────────────────────────────

  @phone
  Scenario: On a phone the list is its page and a press opens the chat alone
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    # The fold puts the caret in its box, and a thumb typing has no bar of
    # buttons under the keyboard: it goes down before the bar is reached for.
    And I put the keyboard down
    # THE THUMB IS THE DOOR: it opens the Chats page.
    When I tap the thumb "Chats"
    Then the address is "/chats"
    And Chats lists "install"
    # THE PRESS OPENS THE CHAT ALONE, in the one pane the screen shows.
    When I press the Chats row "install"
    And there are 1 panes
    And pane 0 is showing "/chat/install"
    And pane 0 is focused
    And the chat page conversation is ready
    And there should be no page errors

  # ── a press on a desktop ─────────────────────────────────────────────

  Scenario: A press on a row opens the chat's own page
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I press the Chats row "install"
    Then the chat "install" is open as a press opens it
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
    Then there are 1 panes
    And pane 0 is showing "/chat/install"
    And pane 0 is focused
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
    When I go back
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the Chats list is absent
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
    When I go back
    # ...AND THE KEY, which is a command rather than a face: it went with the
    # row and it is registered again, which is what its palette row being
    # there to press says. Nothing is waiting, so pressing it does nothing —
    # and the page it did nothing to is the one that was in front.
    When I press the palette shortcut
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
    # now, which for a note is the conversation's own page alone.
    When I press the Chats row "plan-chat"
    Then there are 1 panes
    And pane 0 is showing "/chat/notes/plan.md"
    And pane 0 is focused
    # ...AND THE LINE IS LEFT EXACTLY WHERE IT WAS. Nothing reads this key and
    # nothing writes it, so a file carrying one comes through untouched.
    And the file "notes/plan.md" still carries the line "chat-opens: beside"
    And there should be no page errors

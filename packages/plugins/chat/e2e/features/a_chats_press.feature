@scratch:chat
Feature: A press in Chats opens the chat's own desk
  The sidebar's **Chats** lists the nodes and notes that have a chat, each
  named by its item. A plain press goes to that chat's DESK — a TAB holding
  the item on the left and the conversation on its right, the caret in the
  conversation. Where no tab holds it one opens in front; where a tab does, it
  comes forward instead, and a pane of the tab in front that is already
  showing it is simply focused. The layout is the address, so the pair a press
  opens is the pair a reload restores.

  A README's chat is named after its folder wherever a chat is named, because
  every plugin's builder chat would otherwise read `README`.

  Scenario: A press on a note's chat opens the note and the conversation together
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    And pane 1 is focused
    And the chat page conversation is ready
    # THE LAYOUT IS THE ADDRESS: a reload opens the same two panes.
    When I reload the page
    Then there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    And pane 1 is focused
    And there should be no page errors

  # ...AND IT TAKES NONE OF THE READER'S PANES WITH IT. The pair opens in a
  # tab of its own, so the outline somebody was reading is still there, whole,
  # one tab away — a press in a list of chats opens a conversation, it never
  # closes a page somebody arranged.
  Scenario: A Chats press leaves the tab the reader arranged exactly as it was
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    # TWO PANES A READER ARRANGED, neither of them about this chat.
    When I alt-click the zoom of "install"
    Then there are 2 panes
    And pane 1 is focused
    When I press the Chats row "plan-chat"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    And pane 1 is focused
    And the chat page conversation is ready
    # THE READER'S OWN TAB IS UNTOUCHED, both columns of it.
    When I press tab 0
    Then there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/zoom/#install"
    And there should be no page errors

  # ...AND THE SAME WITH THREE COLUMNS ARRANGED, which is where overwriting
  # one would be cheapest: the press opens its own tab, so a reader with three
  # panes keeps all three of them, in their order, each showing what it showed
  # — the one thing a press on a Chats row must never spend.
  Scenario: A Chats press leaves a three-pane tab's panes untouched
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    # THREE PANES A READER ARRANGED, none of them about this chat.
    When I alt-click the zoom of "install"
    And I alt-click the zoom of "hinges" in pane 1
    Then there are 3 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/zoom/#install"
    And pane 2 is showing "/zoom/#hinges"
    # THE PRESS LANDS WITH THE LEFTMOST PANE FOCUSED, which is the pane that
    # would be overwritten by a press that opened in place.
    When I focus pane 0
    And I press the Chats row "plan-chat"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    And pane 1 is focused
    And the chat page conversation is ready
    # THE READER'S TAB, WHOLE: three panes, in the order they were in.
    When I press tab 0
    Then there are 3 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/zoom/#install"
    And pane 2 is showing "/zoom/#hinges"
    And there should be no page errors

  # ...AND PRESSED AGAIN IT OPENS NOTHING AT ALL. The chat has a desk now, so
  # a second press brings that tab forward — a press that opened a second pair
  # each time grew a tab a press, which is the complaint this stands against.
  Scenario: A Chats press on a chat that has a desk brings its tab forward
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then there are 2 tabs
    And tab 1 is in front
    When I press tab 0
    Then tab 0 is in front
    # THE SECOND PRESS: the same tab, the same two panes, and no third tab.
    When I press the Chats row "plan-chat"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 2 panes
    And pane 0 is showing "/notes/plan.md"
    And pane 1 is showing "/chat/notes/plan.md"
    # ...AND A THIRD PRESS WITH THE DESK ALREADY IN FRONT only moves the
    # caret: the pane that has the conversation is focused where it stands.
    When I focus pane 0
    And I press the Chats row "plan-chat"
    Then there are 2 tabs
    And there are 2 panes
    And pane 1 is focused
    And the chat page conversation is ready
    And there should be no page errors

  Scenario: A node's chat opens beside the node's own page
    Given I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    Then there are 2 panes
    # A ROW HAS NO FILE TO OPEN, so what stands on the left is the row itself,
    # zoomed.
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And the chat page is about the node "install" named "install the cabinets" in "house.olai"
    And there should be no page errors

  Scenario: A README's chat is named after its folder
    Given the vault holds "plugins/swatch/README.md" saying "# Swatch"
    And another writer ties a chat to the note "plugins/swatch/README.md" as "swatch-chat"
    And I open the outline "house.olai"
    Then the Chats row "swatch-chat" reads "swatch" with a file mark
    When I press the Chats row "swatch-chat"
    Then the chat page is about the note "plugins/swatch/README.md" named "swatch"
    And there should be no page errors

  # ON A PHONE NO STRIP DRAWS TABS, so the pair a press opens opens IN PLACE:
  # the panes are the phone's own strip of tabs, the note first and the
  # conversation in front of it.
  @phone
  Scenario: On a phone a press opens the pair in place, and the way back stays in view
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then the pane tabs are shown
    And the pane tabs read "plan | plan · chat"
    And the chat page is about the note "notes/plan.md" named "plan"
    # THE CHAT'S NAME IS THE DOOR TO THE NOTE, and beside names nothing here:
    # the panes are a strip, so it reads *Open plan* — and the note is in it
    # already, so the press goes to that tab rather than adding a second one.
    And the chat's name offers to open "plan"
    When I press the chat's name on its page
    Then the pane tabs read "plan | plan · chat"
    And pane 0 is focused
    # ...AND THE WAY BACK TO THE CONVERSATION IS ONE TAP.
    When I tap pane tab 1
    Then the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    # A CONVERSATION LONGER THAN THE SCREEN, and read to its end — which is
    # the whole of the complaint: the way back must be there at the bottom of
    # a long chat and not only at the top of a short one.
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then the pane tabs stay under the header
    And the chat page's head stays in view
    And there should be no page errors

  # ...AND WITH THE CHAT ALONE, which is what an address handed to somebody
  # opens and the case with no strip at all: the page's own head is the way
  # back, so it is the thing that must not scroll away.
  @phone
  Scenario: On a phone the chat alone keeps its way back to the note in view
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And there are 1 panes
    And the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then the chat page's head stays in view
    # ...and the way back is ON that head: one press puts the note in the next
    # tab.
    And the chat's name offers to open "plan"
    When I press the chat's name on its page
    Then the pane tabs are shown
    And the pane tabs read "plan · chat | plan"
    And there should be no page errors

  # THE PHONE SHOWS ONE PANE AT A TIME, so a chat opened there is the screen:
  # the head, the conversation and the composer are all within it, with
  # nothing to scroll the window itself and the composer against the bottom
  # edge — under the strip the note beside it draws.
  @phone
  Scenario: On a phone the chat page is the whole screen with its composer at the bottom
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then the pane tabs read "plan | plan · chat"
    And the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    And the chat page fills the phone screen
    And there should be no page errors

  # WHAT IS LEFT FOR THE CONVERSATION, as a number, upright and on its side —
  # the band from the lowest pinned thing down to the TOP OF THE BOX somebody
  # types in, which is all a person can read.
  #
  # Only the line with the item's name and its door is pinned; the agent line,
  # the tool row and the switches scroll with the chat. Pinning the whole head
  # left about 190 of a portrait handset's 844 pixels for the conversation and
  # covered the box entirely on its side, which is the complaint this
  # measures.
  @phone
  Scenario: On a phone the conversation gets most of the screen, upright and on its side
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    # THE CHAT ALONE, which is what its own address opens and the only shape
    # a window scrolls on a handset: a pair of panes is two columns on a
    # screen turned on its side, and each column scrolls itself.
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then the chat page's head stays in view
    # UPRIGHT: 456 of 844 pixels, about twenty lines.
    And the conversation gets at least 50% of the screen
    # ON ITS SIDE the screen is 390 points tall and the page is past `md`, so
    # it used to wear a desktop's head and a desktop's spacing on a handset:
    # 56 pixels, two lines, between the pinned line and the box. A screen that
    # short takes the display title, the padding over it and the room under
    # the composer back (`short`, `olai-plugin-chat`'s `all.css`), and what is
    # left is 137 pixels of 390 — six lines, which is a conversation.
    When I turn the phone on its side
    And I scroll the page to its end
    Then the conversation gets at least 33% of the screen
    And there should be no page errors

  # EACH TAB KEEPS ITS OWN PLACE. A split on a phone is one page under a strip
  # of tabs, and the window is what scrolls — so without this the note and the
  # conversation shared one scroll: going to the chat landed at the top of it,
  # thousands of pixels above the newest line, and going back and forth
  # drifted.
  @phone
  Scenario: On a phone split each tab keeps its place and the chat opens at its end
    Given the vault holds a note long enough to scroll "notes/plan.md"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    # A CONVERSATION LONGER THAN THE SCREEN, and the note beside it as a tab:
    # the chat's name is the door, and where the panes are a strip it puts the
    # note in the NEXT tab and goes there.
    When I ask the agent "flood"
    And the agent is idle
    And I press the chat's name on its page
    Then the pane tabs read "plan · chat | plan"
    And pane 1 is focused
    # THE NOTE IS READ PART WAY DOWN and left there.
    When I scroll this tab down a screen
    And I remember where this tab stands
    And I press Alt+Left
    # THE CHAT OPENS AT ITS END, as it does in a column on a desktop: at it
    # to the pixel, and still following, so the way back is not offered.
    Then this tab is at the end of what it shows
    And the page is at its end
    And the way back to the newest words is not offered
    When I press Alt+Right
    Then this tab stands where it was left
    # ...AND BACK AGAIN, both ways, with no drift either way.
    When I press Alt+Left
    Then this tab is at the end of what it shows
    And the page is at its end
    And the way back to the newest words is not offered
    When I press Alt+Right
    Then this tab stands where it was left
    And there should be no page errors

  # THE TAB'S RESTORE GIVES WAY TO THE CONVERSATION. The chat's tab is left
  # at its end with the keyboard up, and the keyboard goes down on the note's,
  # so the place saved for the chat is past the floor of the taller page it
  # comes back to, and the layout goes on asking for it as the page grows.
  # The conversation has already put the page at its end; when the reply
  # that was waiting its turn then grows the page, the ask must not write the
  # old place back over it, which the conversation would read as a hand going
  # up and stop following. No key, touch or pointer moves after the tab comes
  # back: only the reply.
  @phone
  Scenario: On a phone split a chat's tab stays at its end and following when a reply grows it after the keyboard went down
    Given the vault holds a note long enough to scroll "notes/plan.md"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I press the chat's name on its page
    Then the pane tabs read "plan · chat | plan"
    When I press Alt+Left
    Then pane 0 is focused
    And the page is at its end
    When I ask the agent "hold"
    Then the agent is working
    When the page is the size "a phone with its keyboard up" gives
    # Sent while a turn runs, so it waits its turn.
    And I ask the agent "stream"
    Then the page is at its end
    # The box lets go of the caret first, or Alt and an arrow move it.
    When I put the keyboard down
    And I press Alt+Right
    Then pane 1 is focused
    When the page is the size "an iPhone 13 in Safari" gives
    And I press Alt+Left
    Then pane 0 is focused
    When the agent is released
    Then the agent's answer mentions "the whole of what a kitchen is"
    And the agent is idle
    And the page is at its end
    And the way back to the newest words is not offered
    And there should be no page errors

  # ...AND THE PLACE BELONGS TO THE PAGE AS WELL AS THE TAB. A link pressed
  # inside a chat opens in the OTHER tab, which is a NEW page arriving in a
  # tab that was left part way down a note — and a place remembered by tab
  # alone put that new page at the old note's offset, half way into something
  # nobody had read a word of.
  @phone
  Scenario: On a phone a link from the chat opens at the top and the note keeps its place
    Given the vault holds a note long enough to scroll "notes/plan.md"
    And the vault holds a note long enough to scroll "notes/cabinets.md"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    When I ask the agent "links"
    Then the agent's answer mentions "the cabinets note"
    When I press the chat's name on its page
    Then the pane tabs read "plan · chat | plan"
    And pane 1 is focused
    # THE NOTE IS READ PART WAY DOWN and left there.
    When I scroll this tab down a screen
    And I remember where this tab stands
    And I press Alt+Left
    # THE LINK OPENS ITS NOTE IN THE OTHER TAB — a page that tab has never
    # shown, so it arrives at its first line.
    When I follow the link "the cabinets note" in the agent's answer
    Then pane 1 is showing "/notes/cabinets.md"
    And pane 1 is focused
    And this tab is at the top of what it shows
    # ...AND THE NOTE THAT TAB WAS READING STILL HAS ITS PLACE. Back puts the
    # note in that tab again, and going to it lands on the line the reader
    # left — a place kept by tab alone was the cabinets note's top by then,
    # and the plan started again from its first word.
    When I go back
    Then pane 1 is showing "/notes/plan.md"
    When I press Alt+Right
    Then this tab stands where it was left
    And there should be no page errors

  # WHILE A TURN RUNS, THE PAGE STILL FITS THE PHONE. A running turn adds
  # Cancel and Interrupt beside Send. In a row that did not wrap, that pushed
  # Send past the screen's edge: the page grew wider than the phone, the phone
  # zoomed out to fit it, and the window's height changed under a conversation
  # following its newest line.
  @phone
  Scenario: While a turn runs on a phone, the page is no wider than the screen
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    # The narrowest phone anything must fit, where a wrapped row would show
    # first.
    And the page is the size "a small phone" gives
    Then the chat page conversation is ready
    When I ask the agent "hold"
    Then the agent is working
    And the composer offers an interruption
    And the page is no wider than the screen
    When the agent is released
    Then the agent is idle
    And there should be no page errors

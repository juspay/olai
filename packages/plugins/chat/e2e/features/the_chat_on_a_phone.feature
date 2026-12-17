@scratch:chat
Feature: The chat on a phone
  A phone gives a page far less than its screen: Safari on an iPhone 13 keeps
  664 of its 844 points while its bars show. So the chat's own page spends
  nothing it does not need: no thumb bar under it, its typing box one line
  while empty, and only the box's own edge between **Send** and the bottom of
  the screen. Its box stands still while the page scrolls under it. A person
  leaves the page by a room word, the chat's name, or Back.

  # ── the room the conversation gets ──────────────────────────────────────

  # THE BAND A PERSON READS, at the sizes phones really give a page: from the
  # pinned name line down to the top of the typing box, after a long chat has
  # come to its end and gone quiet.
  @phone
  Scenario Outline: On <phone> the conversation gets two thirds of the page and nothing lies under Send
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "<phone>" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then the conversation gets at least 65% of the screen
    And Send is at most a line above the foot of the screen
    And there should be no page errors

    Examples:
      | phone                   |
      | an iPhone 13 in Safari  |
      | the Fold's cover screen |
      | the Fold's inner screen |

  # THE FOLD OPENED AND SHUT AGAIN under a reader at the end of a chat, with
  # words typed: the page stays at its end and goes on following, the words
  # stay in the box, and the row under it stays one row at each size.
  @phone
  Scenario: On the Fold a chat at its end stays there, following, with its draft, as the phone opens and shuts
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "the Fold's cover screen" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I type "stream slow" into the chat
    And I put the keyboard down
    And the page is the size "the Fold's inner screen" gives
    Then the page is at its end
    And the chat input reads "stream slow"
    And the controls under the box stand on one row
    When the page is the size "the Fold's cover screen" gives
    Then the page is at its end
    And the chat input reads "stream slow"
    And the controls under the box stand on one row
    # STILL FOLLOWING: the words typed before the fold opened, sent now, are
    # a reply the page follows to its end.
    When I send the chat message
    Then the agent is working
    When the agent is idle
    Then the page is at its end
    And there should be no page errors

  # THE BOX DOES NOT SLIDE: where the foot stands at the end of the page and
  # where it is pinned while the page scrolls are the same place, on a chat's
  # own page and on a node's.
  @phone
  Scenario: On a phone the chat page's typing box stays put as the page scrolls up from its end
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then the typing box stays where it is while the page scrolls 200 pixels up from its end
    And there should be no page errors

  # ...AND A NODE'S PAGE KEEPS ITS THUMB BAR, with the box standing on it.
  @phone
  Scenario: On a phone a node's page keeps its thumb bar, with the box standing on it
    Given I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    # The box keeps the caret after a send, and the bar stands aside while a
    # thumb types: the keyboard goes down first.
    And I put the keyboard down
    Then the thumb bar is drawn
    And Send is at most a line and a half above the thumb bar
    And the typing box stays where it is while the page scrolls 200 pixels up from its end
    And there should be no page errors

  # ...AND ON A DESKTOP, where a node's page pads its foot more than the
  # clearance: the box reaches through what its page really pads.
  Scenario: On a desktop the chat page's typing box stays put as the page scrolls up from its end
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then the typing box stays where it is while the page scrolls 200 pixels up from its end
    And there should be no page errors

  # Under 56rem wide the fold is drawn; 1300 tall holds the whole fold and its Latest.
  Scenario: In a 900px window a node's typing box stays put as the page scrolls up from its end
    When the window is 900 by 1300
    Given I open the plain node composer for "install"
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then the typing box stays where it is while the page scrolls 200 pixels up from its end
    And there should be no page errors

  # ── a hand on the conversation ──────────────────────────────────────────

  # A HAND THAT MOVES UP LETS GO AT ONCE. Safari's bar sliding away makes the
  # page taller and lowers its top to fit, which is the browser's move; the
  # page is not then written back to its end when the bar comes back.
  @phone
  Scenario: On a phone a finger that pulls the page back keeps it there while a browser bar slides
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And a slow finger pulls the page back 30 pixels
    And the page is the size "an iPhone 13 in Safari with its bar away" gives
    And the page is the size "an iPhone 13 in Safari" gives
    Then the page has not been pulled back to its end
    And the way back to the newest words is offered
    And there should be no page errors

  # ...AND WHILE A REPLY STREAMS: the words keep coming under a reader who has
  # left them, the way back says so, and a tap on it is an arrival.
  @phone
  Scenario: On a phone a finger that pulls back during a reply is left there, and Latest follows the reply again
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I ask the agent "stream slow"
    Then the agent is working
    When a slow finger pulls the page back 30 pixels
    Then the page stays where the finger left it while the reply grows
    And the way back to the newest words is offered
    And the way back says new words have arrived
    When I tap Latest
    Then the page is at its end
    And the way back to the newest words is not offered
    When the agent is idle
    Then the page is at its end
    And there should be no page errors

  # THE DOT IS NEWS: none while nothing has come, and it lights when a reply
  # arrives under a reader who is up the page. Back at the end, the way back
  # is gone.
  @phone
  Scenario: On a phone the way back lights when a reply arrives and goes at the end
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I scroll the page up 400 pixels
    Then the way back to the newest words is offered
    And the way back says nothing new has arrived
    When I ask the agent "and the hinges"
    Then the way back says new words have arrived
    When the agent is idle
    And I scroll the page to its end
    Then the way back to the newest words is not offered
    And there should be no page errors

  # THE WAY BACK IS EVERY CONVERSATION'S, at every size: on a desktop's chat
  # page...
  Scenario: On a desktop Latest takes a chat's page back to its end, and it follows again
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I scroll the page up 400 pixels
    Then the way back to the newest words is offered
    When I press Latest
    Then the page is at its end
    And the way back to the newest words is not offered
    When I ask the agent "stream slow"
    Then the agent is working
    When the agent is idle
    Then the page is at its end
    And there should be no page errors

  # ...and in a fold, which scrolls inside itself: the way back stands over
  # the fold's own last lines, and takes the fold, not the page, to its end.
  # Under 56rem wide the fold is drawn; 1300 tall holds the whole fold and its Latest.
  Scenario: In a 900px window a fold's Latest stands over its last lines and takes the fold back to its end
    When the window is 900 by 1300
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the fold's conversation up 200 pixels
    Then the way back to the newest words is offered
    And the way back stands inside the fold, over its last lines, whole and on screen
    When I press Latest
    Then the fold's conversation is at its end
    And the way back to the newest words is not offered
    And there should be no page errors

  # ── a keyboard over the page ────────────────────────────────────────────

  # CHROME ON ANDROID SHRINKS THE PAGE UNDER ITS KEYBOARD, to about 364 of an
  # iPhone-sized 664: the conversation still has two fifths of what is left.
  @phone
  Scenario: With a phone's keyboard up the conversation keeps two fifths of the page
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I tap the typing box
    And the page is the size "a phone with its keyboard up" gives
    And I scroll the page to its end
    Then the conversation gets at least 40% of the screen
    And there should be no page errors

  # A LONG DRAFT STOPS AT TWO FIFTHS OF WHAT CAN BE SEEN, not of the tallest
  # the window has been: the strip over a keyboard is all there is.
  @phone
  Scenario: With a phone's keyboard up a long draft stops at two fifths of the page
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I tap the typing box
    And the page is the size "a phone with its keyboard up" gives
    And I type a draft of 30 lines into the chat
    Then the typing box is no taller than 40% of the page
    And there should be no page errors

  # SAFARI ZOOMS INTO A FIELD SET UNDER 16 PIXELS, and leaves the page zoomed:
  # every field a thumb types in on a chat is set at 16 or more, at the
  # default size and at the smaller one.
  @phone
  Scenario Outline: On a phone the fields a thumb types in on a chat are 16 pixels or more, at the <size> size
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the outline "house.olai"
    And I set Size to "<size>"
    And I open the document "notes/plan.md"
    Then the "document line's box" is set at 16 pixels or more
    When I open the plain node composer for "install"
    Then the "plain composer" is set at 16 pixels or more
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    And the "chat box" is set at 16 pixels or more
    # The model list opens only while no turn runs, so it is read before the
    # question that holds one open.
    When I open the session settings
    Then the "model filter" is set at 16 pixels or more
    When I press "Escape" in the model filter
    And I ask the agent "ask"
    Then the chat shows a question
    And the "question's other box" is set at 16 pixels or more
    And there should be no page errors

    Examples:
      | size   |
      | large  |
      | medium |

  # ── one row under the box, one line above it ────────────────────────────

  # THE ROW UNDER THE BOX STAYS ONE ROW in every state it has, down to the
  # narrowest phone: the camera, the video and the agent's commands are inside
  # "+", so a turn adds Cancel and Interrupt beside Send and nothing wraps.
  @phone
  Scenario Outline: On <phone> the controls under the box stay on one row in every state
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "<phone>" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And the controls under the box stand on one row
    When I ask the agent "hold"
    Then the agent is working
    And the composer offers an interruption
    And the controls under the box stand on one row
    When the agent is released
    Then the agent is idle
    When I ask the agent "ask"
    Then the chat shows a question
    And the controls under the box stand on one row
    When I cancel the turn
    Then the agent is idle
    # A SEND REFUSED keeps its words, and Send says it will send them again:
    # the widest Send there is. A node named in the message and then gone
    # from its outline is what the server refuses.
    When I type "context @ord" into the chat
    Then the completion offers "order"
    When I press "Enter" in the chat
    Then the composer is armed with "order"
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"demo","parent":"kitchen","ord":"a0","title":"take out the old counters","done":"2026-08-03"}
      {"id":"install","parent":"kitchen","ord":"a2","title":"install the cabinets","doing":"2026-08-02"}
      """
    # ...gone from the server too, which another tab reading the outline shows.
    And I open another browser tab
    And I open the outline "house.olai"
    Then the node "order" is not shown
    When I use the original browser tab
    And I send the chat message
    Then the chat shows a refusal
    And Send says "Send again"
    And the controls under the box stand on one row
    And there should be no page errors

    Examples:
      | phone                   |
      | a small phone           |
      | the Fold's cover screen |
      | an iPhone 13 in Safari  |

  # WHAT THE AGENT IS DOING IS READ WHOLE on the narrowest phones, through a
  # whole turn; the promise that a message waits its turn gives way to it.
  @phone
  Scenario Outline: On <phone> the foot line says what the agent is doing whole
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "<phone>" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "hold"
    Then the agent is working
    And the foot line says what the agent is doing whole, and the promise gives way
    When the agent is released
    Then the agent is idle
    And there should be no page errors

    Examples:
      | phone                  |
      | a small phone          |
      | an iPhone 13 in Safari |

  # A TURN MAKES THE FOOT TALLER BY ONE LINE AND NOTHING ELSE: what the
  # agent is doing, said once above the box, and the row under it unwrapped.
  @phone
  Scenario: On a phone a turn adds one status line to the foot, and takes it away again
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I remember where the typing box stands
    And I ask the agent "stream slow"
    Then the agent is working
    And the typing box stands no more than the status line higher than it did
    And the controls under the box stand on one row
    When the agent is idle
    Then the typing box stands where it did
    And there should be no page errors

  # A QUESTION WAITING is said once, on the status line: the note row under
  # the box does not say it again.
  @phone
  Scenario: On a phone a question waiting is said once in the foot
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "ask"
    Then the chat shows a question
    And the foot says "Waiting on your answer" once
    And there should be no page errors

  # "+" IS A MENU, and a keyboard reaches it: opened with a key the caret is
  # on its first row, and Escape shuts it and hands the caret back.
  @phone
  Scenario: On a phone + opens from the keyboard on its first row, and Escape gives the caret back
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I open + from the keyboard
    Then the caret is on the first row of +
    When I press "Escape"
    Then + is shut with the caret on it
    And there should be no page errors

  # ── the agent's controls, at hand ───────────────────────────────────────

  # THE AGENT LINE SCROLLS AWAY WITH THE CHAT ON A PHONE, thousands of pixels
  # above the newest words after a long reply. The mark beside the chat's name
  # stays pinned, and a tap on it hangs that line under the name.
  @phone
  Scenario: On a phone the mark beside the chat's name hangs the agent line under it, and the page stays put
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I remember where this tab stands
    When I tap the mark beside the chat's name
    Then the agent line hangs under the chat's name, with its model, Fresh start and Close on screen
    And this tab stands where it was left
    When I tap the mark beside the chat's name
    Then the agent line under the chat's name is shut
    And this tab stands where it was left
    When I tap the mark beside the chat's name
    And I tap the conversation
    Then the agent line under the chat's name is shut
    When I tap the mark beside the chat's name
    And I press "Escape"
    Then the agent line under the chat's name is shut
    And there should be no page errors

  @phone
  Scenario: On a phone another model chosen from the line under the name is the chat's, and the line shuts
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    When I tap the mark beside the chat's name
    And I choose the model "Fake Two" from the line under the chat's name
    Then the panel header names the model "Fake Two"
    And the agent line under the chat's name is shut
    And there should be no page errors

  @phone
  Scenario: On a phone a fresh start from the line under the name starts fresh, and the line shuts
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan"
    When I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    And I ask from the chat page "what is left to decide"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I remember this conversation as "before"
    When I tap the mark beside the chat's name
    And I start fresh from the line under the chat's name
    Then the panel has a different conversation from "before"
    And the agent line under the chat's name is shut
    And there should be no page errors

  # Fresh start is two taps from the box here, so a message can follow it
  # before the new conversation has opened. It is for the new chat.
  @phone
  Scenario: On a phone a message sent while Fresh start opens goes to the new chat
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan"
    When I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    And I ask from the chat page "what is left to decide"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And the agent is idle
    When I remember this conversation as "before"
    And the next agent boot will hang
    And I tap the mark beside the chat's name
    And I start fresh from the line under the chat's name
    Then the fresh start's own open is held
    When I ask the agent "for the new chat"
    Then the old box says the agent is starting, with my message waiting
    And the conversation "before" holds no message "for the new chat"
    When the agent is released
    Then the panel has a different conversation from "before"
    And the agent has answered "for the new chat" exactly once
    And the chat input reads ""
    And there should be no page errors

  @phone
  Scenario: On a phone Close from the line under the name closes the chat, and the line goes with it
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    When I tap the mark beside the chat's name
    And I close the chat from the line under the chat's name
    Then the chat page offers to chat about "plan"
    And the note "notes/plan.md" has no chat
    And there should be no page errors

  # OPENING AND SHUTTING IT DISTURBS NOTHING UNDER IT, a reply being followed
  # to its end included.
  @phone
  Scenario: On a phone the line under the name opens and shuts while a reply is followed to its end
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    And I ask the agent "stream slow"
    Then the agent is working
    When I tap the mark beside the chat's name
    Then the agent line hangs under the chat's name, with its model, Fresh start and Close on screen
    When I tap the mark beside the chat's name
    Then the agent line under the chat's name is shut
    When the agent is idle
    Then the page is at its end
    And there should be no page errors

  # WHERE THE AGENT LINE IS THE STATUS BAR, the mark is only a mark.
  Scenario: On a desktop the mark beside the chat's name is not a button
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And the mark beside the chat's name is not a button
    And there should be no page errors

  # ── a finger's size ─────────────────────────────────────────────────────

  # EVERYTHING A THUMB PRESSES ON A CHAT'S PAGE IS A FINGER'S SIZE, in each
  # state the page is in while somebody reads it: quiet at its end, up the
  # page with the way back offered, a reply arriving, "+" open, the agent line
  # open with its model list, and two questions waiting.
  @phone
  Scenario: On a phone every control on a chat's page is a finger's size
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "flood"
    And the agent is idle
    And I scroll the page to its end
    Then every control on the chat page that is on screen is a finger's size
    When I scroll the page up 400 pixels
    Then the way back to the newest words is offered
    And every control on the chat page that is on screen is a finger's size
    When I scroll the page to its end
    And I ask the agent "stream slow"
    Then the agent is working
    And every control on the chat page that is on screen is a finger's size
    When the agent is idle
    And I open + with a finger
    Then every control on the chat page that is on screen is a finger's size
    When I press "Escape"
    And I tap the mark beside the chat's name
    And I open the model list on the line under the chat's name
    Then every control on the chat page that is on screen is a finger's size
    When I press "Escape"
    And I press "Escape"
    And I ask the agent "ask two"
    Then the chat shows a question
    And every control on the chat page that is on screen is a finger's size
    And there should be no page errors

  # ...AT THE TOP OF A CHAT: the agent line, the tool servers and the wakes
  # the chat has standing, the earlier chats and Earlier messages, under the
  # pinned name; and the question a fresh start asks, whose two answers stand
  # side by side.
  @phone
  Scenario: On a phone the top of a chat's page and a fresh start's question are a finger's size
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan"
    When I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    And I ask from the chat page "what is left to decide"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And I remember this conversation as "before"
    When I tap the mark beside the chat's name
    And I press Fresh start on the line under the chat's name
    Then every control on the chat page that is on screen is a finger's size
    When I confirm the fresh start
    # What this scenario sends next is for the new conversation, so it waits
    # until that conversation is the one on the page.
    Then the panel has a different conversation from "before"
    And the chat page conversation is ready
    When I ask the agent "done alcove"
    And the agent is idle
    And I ask the agent "benchmark-transcript"
    And the agent is idle
    # OPENED AGAIN, the page draws the newest rows and the rest wait behind
    # Earlier messages at its top.
    And I open the address "/chat/notes/plan.md"
    Then the chat page conversation is ready
    And the chat page draws 60 rows, and Earlier messages offers the rest
    When I scroll the page to its top
    Then every control on the chat page that is on screen is a finger's size
    And there should be no page errors

  # ...IN THE COMPOSER'S OWN LISTS AND CHIPS: the rows the box completes from,
  # and the × on a node the message is about and on a file attached to it.
  @phone
  Scenario: On a phone the composer's completion rows and chips are a finger's size
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I type "look at @hing" into the chat
    Then the completion offers "hinges"
    And every control on the chat page that is on screen is a finger's size
    When I accept the completion
    Then the composer is armed with "hinges"
    When I pick "notes.txt" with the attach button
    Then the composer is holding "notes.txt", showing how big it is
    And every control on the chat page that is on screen is a finger's size
    And there should be no page errors

  # ...AND IN A SIGN-IN, where the chat page draws it: the scripted login's
  # methods, its code box (16 pixels or more, so Safari does not zoom into
  # it) and its buttons. Nothing here signs in anywhere.
  @phone @claude @signin
  Scenario: On a phone the scripted sign-in on a chat's page is a finger's size
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    And the page is the size "an iPhone 13 in Safari" gives
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I type "/login" into the chat
    And I send the chat message
    Then the panel offers a sign-in
    When I put the keyboard down
    Then every control on the chat page that is on screen is a finger's size
    When I press the sign-in for "claude-ai-login"
    Then the sign-in is running "claude-ai-login"
    And the "sign-in code box" is set at 16 pixels or more
    When I put the keyboard down
    Then every control on the chat page that is on screen is a finger's size
    When I type "123456" into the sign-in
    Then the panel offers no sign-in
    And there should be no page errors

  # A FOLD'S LINE IN THE LAST STRETCH OF A DESKTOP'S WINDOW opens its model
  # list to the side with the room: whole, on screen, and tall enough to
  # hold its rows.
  # The row is the last of a long list, so its fold stands far enough down
  # the page that a list opened above its line has room for every row.
  # Under 56rem wide the fold is drawn; 1300 tall holds the fold at the foot of the window.
  Scenario: In a 900px window a fold's model list opened at the foot is whole and on screen
    When the window is 900 by 1300
    Given I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}
      {"id":"shelf-1","parent":"kitchen","ord":"b01","title":"fit shelf 1"}
      {"id":"shelf-2","parent":"kitchen","ord":"b02","title":"fit shelf 2"}
      {"id":"shelf-3","parent":"kitchen","ord":"b03","title":"fit shelf 3"}
      {"id":"shelf-4","parent":"kitchen","ord":"b04","title":"fit shelf 4"}
      {"id":"shelf-5","parent":"kitchen","ord":"b05","title":"fit shelf 5"}
      {"id":"shelf-6","parent":"kitchen","ord":"b06","title":"fit shelf 6"}
      {"id":"shelf-7","parent":"kitchen","ord":"b07","title":"fit shelf 7"}
      {"id":"shelf-8","parent":"kitchen","ord":"b08","title":"fit shelf 8"}
      {"id":"shelf-9","parent":"kitchen","ord":"b09","title":"fit shelf 9"}
      {"id":"shelf-10","parent":"kitchen","ord":"b10","title":"fit shelf 10"}
      {"id":"shelf-11","parent":"kitchen","ord":"b11","title":"fit shelf 11"}
      {"id":"shelf-12","parent":"kitchen","ord":"b12","title":"fit shelf 12"}
      {"id":"shelf-13","parent":"kitchen","ord":"b13","title":"fit shelf 13"}
      {"id":"shelf-14","parent":"kitchen","ord":"b14","title":"fit shelf 14"}
      {"id":"pantry","parent":"kitchen","ord":"c0","title":"stock the pantry"}
      """
    And I open the outline "house.olai"
    And I open the "claude" agent on node "pantry"
    And the node agent's fold is ready
    When the window ends just under the fold's agent line
    And I open the session settings
    Then the open model list is whole, on screen, and holds its rows
    And there should be no page errors

  # A LIST HUNG FROM A LINE LOW ON THE SCREEN stops at the bar of buttons
  # under it, where its last rows would otherwise be drawn and pressable by
  # nothing.
  @phone
  Scenario: On a phone a node's model list stops above the bar of buttons
    Given I open the plain node composer for "install"
    And the page is the size "an iPhone 13 in Safari" gives
    When I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I put the keyboard down
    And I bring the page's agent line to the middle of the screen
    Then the page's agent line stands too low for a whole model list above the thumb bar
    When I open the session settings
    # The list's filter takes the caret, and with it the keyboard; put down,
    # the bar of buttons is back under the list.
    And I put the keyboard down
    Then the open model list ends above the thumb bar
    And there should be no page errors

  # SAY, ON A ROW OF THE CHATS LIST ON A PHONE, stands beside the time it was
  # last heard from rather than over it, and a finger's height.
  @phone
  Scenario: On a phone a chat's row in the Chats page keeps Say clear of its time
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "hello"
    And the agent is idle
    When I open the address "/chats"
    Then the Chats page is open
    And the Chats row "plan-chat" keeps Say clear of its time
    And there should be no page errors

  # ── no thumb bar on a chat's own page ───────────────────────────────────

  # IN EVERY STATE THE PAGE DRAWS: the door of an item with no chat yet, the
  # conversation, and the note that went while its chat was open.
  @phone
  Scenario: On a phone a chat's page offers the way back to Chats
    Given the vault holds "notes/plan.md" saying "# Plan"
    When I open the address "/chat/notes/plan.md"
    Then the chat page offers to chat about "plan"
    When I press the chat page's way back to Chats
    Then the address is "/chats"
    And the Chats page is open
    And there should be no page errors

  @phone
  Scenario: On a phone a chat's page draws no thumb bar, with a door, a conversation or a lost note
    Given the vault holds "notes/plan.md" saying "# Plan"
    When I open the address "/chat/notes/plan.md"
    Then the chat page offers to chat about "plan"
    And there is no thumb bar
    When I ask from the chat page "what is left to decide"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And there is no thumb bar
    When the file "notes/plan.md" is renamed to "notes/kitchen-plan.md"
    Then the chat page says the note is gone
    And there is no thumb bar
    And there should be no page errors

  # A PHONE SPLIT IS ONE PAGE AT A TIME under a strip of tabs: the bar goes
  # with the chat's tab and comes back with the note's.
  @phone
  Scenario: On a phone split the thumb bar goes with the chat's tab and comes back with the note's
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And there is no thumb bar
    When I alt-click the chat's name on its page
    Then the pane tabs read "plan · chat | plan"
    And pane 1 is focused
    And the thumb bar is drawn
    When I press Alt+Left
    Then pane 0 is focused
    And there is no thumb bar
    And there should be no page errors

  # ── the ways out ────────────────────────────────────────────────────────

  # THE WAY TO EVERYTHING ELSE: Today and the files live in the Files room and
  # the Chats list is its own page, and the thumb bar comes back with any page
  # but another chat.
  @phone
  Scenario: On a phone a chat's page leads to today, to another chat and to a file
    Given the vault holds "notes/plan.md" saying "# Plan"
    And the vault holds "notes/cabinets.md" saying "# Cabinets"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And another writer ties a chat to the note "notes/cabinets.md" as "cabinets-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I open the address "/files"
    And I follow the Today row
    Then the day open is today
    And the thumb bar is drawn
    When I open the address "/chat/notes/plan.md"
    Then the chat page conversation is ready
    When I open the address "/chats"
    And I press the Chats row "cabinets-chat"
    Then the chat page is about the note "notes/cabinets.md" named "cabinets"
    And there is no thumb bar
    When I open the address "/files"
    And I tap the outline "house.olai"
    Then there are 1 panes
    And pane 0 is showing "/house.olai"
    And the thumb bar is drawn
    And there should be no page errors

  # A CAPTURE IS THE PALETTE'S `+ ` MODE, and the header's search button opens
  # the palette from a chat's page as from any other.
  @phone
  Scenario: On a phone the header's search reaches a capture from a chat's page
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I tap the header search
    Then the command palette is open
    When I type "+ milk, and the good kind" into the palette box
    And I press "Enter" in the palette
    Then "_olai/Inbox.olai" holds exactly 1 node titled "milk, and the good kind"
    And there should be no page errors

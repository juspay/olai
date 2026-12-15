@scratch:chat
Feature: The chat on a phone
  A phone gives a page far less than its screen: Safari on an iPhone 13 keeps
  664 of its 844 points while its bars show. So the chat's own page spends
  nothing it does not need: no thumb bar under it, its typing box one line
  while empty, and only the box's own edge between **Send** and the bottom of
  the screen. Its box stands still while the page scrolls under it. A person
  leaves the page by the menu button, the chat's name, or Back.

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
    Then the thumb bar is drawn
    And Send is at most a line and a half above the thumb bar
    And the typing box stays where it is while the page scrolls 200 pixels up from its end
    And there should be no page errors

  # ── no thumb bar on a chat's own page ───────────────────────────────────

  # IN EVERY STATE THE PAGE DRAWS: the door of an item with no chat yet, the
  # conversation, and the note that went while its chat was open.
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
    When I press the chat's name on its page
    Then the pane tabs read "plan · chat | plan"
    And pane 1 is focused
    And the thumb bar is drawn
    When I press Alt+Left
    Then pane 0 is focused
    And there is no thumb bar
    And there should be no page errors

  # ── the ways out ────────────────────────────────────────────────────────

  # THE MENU BUTTON IS THE WAY TO EVERYTHING ELSE: the drawer holds Today, the
  # Chats list and the files, and the thumb bar comes back with any page but
  # another chat.
  @phone
  Scenario: On a phone the menu button leads from a chat's page to today, to another chat and to a file
    Given the vault holds "notes/plan.md" saying "# Plan"
    And the vault holds "notes/cabinets.md" saying "# Cabinets"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And another writer ties a chat to the note "notes/cabinets.md" as "cabinets-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I tap the burger
    And I follow the Today row
    Then the day open is today
    And the thumb bar is drawn
    When I open the address "/chat/notes/plan.md"
    Then the chat page conversation is ready
    When I tap the burger
    And I press the Chats row "cabinets-chat"
    Then the chat page is about the note "notes/cabinets.md" named "cabinets"
    And there is no thumb bar
    When I tap the burger
    And I tap the outline "house.olai"
    Then pane 1 is showing "/house.olai"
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

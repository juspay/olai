Feature: The thumb bar — a phone's four doors at the foot of the screen

  A phone has no list on screen and no ⌘K. The frame pins a bar to the foot of
  a phone's screen (`layout.thumbs`, in `src/Frame.tsx`): the three rooms —
  Now, Files, Chats — and capture's `+`. A desktop has the header's three
  words and the palette, and draws no bar.

  @phone
  Scenario: A phone draws Now, Files, Chats and Capture at the foot of the screen
    Given I open the outline "house.olai"
    Then the thumb bar holds "Now Files Chats Capture"
    And the thumb bar is a finger's height at the foot of the screen
    And the frame reserves the thumb bar's height under the page
    And there should be no page errors

  Scenario: A desktop draws no thumb bar
    Given I open the outline "house.olai"
    Then there is no thumb bar
    And there should be no page errors

  @phone
  Scenario: On a phone the status dot holds Preferences and Plugins
    Given I open the outline "house.olai"
    When I open the health popover
    Then the health popover lists, in order:
      | connection      |
      | prefs-trigger   |
      | plugins-trigger |
    When I tap the Preferences door
    Then the preferences are open
    And there should be no page errors

  @phone
  Scenario: A phone has no menu button and no drawer
    Given I open the outline "house.olai"
    Then a phone has no menu button and no drawer
    And there should be no page errors

  @phone
  Scenario: Now and Files are one tap away, and the one open is lit
    Given I open the address "/files"
    Then the thumb "Files" is current
    And the thumb "Now" is not current
    When I tap the thumb "Now"
    Then the Now page is open from the bar
    And the thumb "Now" is current
    And the thumb "Files" is not current
    When I tap the thumb "Files"
    Then the address is "/files"
    And the Files list is the page
    And the thumb "Files" is current
    And the thumb "Now" is not current
    When I press the file "house.olai" in the Files page
    Then the address is "/house.olai"
    When I go back
    Then the address is "/files"
    And there should be no page errors

  @phone
  Scenario: The Chats thumb opens the page of conversations
    Given I open the outline "house.olai"
    Then the Chats thumb counts nobody
    When I tap the thumb "Chats"
    Then the address is "/chats"
    And the Chats page is open
    And the thumb "Chats" is current
    And there should be no page errors

  @phone @scratch:chat
  Scenario: The Chats thumb counts the agents waiting on a person and lands on the list
    Given I open the outline "house.olai"
    When I hold a finger on the node "install"
    Then the node menu is open
    When I choose "Start an agent" from the node menu
    Then the panel header names the node agent "install the cabinets"
    When I ask the agent "ask"
    Then the chat shows a question
    # The box keeps the caret after a send, and a thumb typing has no bar of
    # buttons under the keyboard: it goes down before the bar is read.
    And I put the keyboard down
    And the Chats thumb counts 1 waiting
    When I tap the thumb "Chats"
    Then the address is "/chats"
    And the Chats page is open
    And the thumb "Chats" is current
    And there should be no page errors

  # A chat whose agent has stopped is owed nothing: it keeps its seat in the
  # list and says "Not running" there, and the thumb's badge stays away.
  @phone @scratch:chat
  Scenario: A chat whose agent has gone is not counted on the thumb
    Given I open the outline "house.olai"
    When I hold a finger on the node "install"
    Then the node menu is open
    When I choose "Start an agent" from the node menu
    Then the panel header names the node agent "install the cabinets"
    # Read on the chat itself, so the drawer stays shut until the thumb opens
    # it: the row's "Not running" below is what says the chat has gone.
    When I ask the agent "crash"
    Then the chat eventually shows "the agent exited"
    # The box keeps the caret after a send, and a thumb typing has no bar of
    # buttons under the keyboard: it goes down before the bar is read.
    And I put the keyboard down
    And the Chats thumb counts nobody
    When I tap the thumb "Chats"
    Then the address is "/chats"
    And the Chats page is open
    And the Chats row "install" says "Not running"
    And there should be no page errors

  @phone @scratch:empty
  Scenario: The Capture thumb is a line in the Inbox in two taps
    Given I open the app
    And I mark the page
    When I tap the thumb "Capture"
    Then the command palette is open
    And the palette box reads "+ "
    When I type "milk, and the good kind" into the palette box
    And I press "Enter" in the palette
    Then "_olai/Inbox.olai" holds exactly 1 node titled "milk, and the good kind"
    And the page has not reloaded
    And there should be no page errors

  # A THUMB TYPING HAS THE KEYBOARD UP, and the bar of buttons would be drawn
  # on it, in the one strip left to read. The bar stands aside while a text
  # field has the caret, the page keeps no room for it, and both come back
  # when the keyboard goes down.
  @phone
  Scenario: While a thumb types, the bar stands aside and its room goes with it
    Given I open the outline "house.olai"
    Then the thumb bar is drawn
    When I note which thumb bar is drawn
    And I click the title of "install"
    Then there is no thumb bar
    And the page keeps room for the home indicator alone
    And the thumb bar is out of reach of the keyboard and a screen reader
    When I put the keyboard down
    Then the thumb bar is drawn
    # SHOWN AGAIN, NOT BUILT AGAIN: the bar and every door in it stayed on
    # the page, hidden, while the keyboard was up.
    And the thumb bar is the one drawn before the keyboard went up
    And there should be no page errors

  Scenario: Typing on a desktop leaves the foot of the page as it was
    Given I open the outline "house.olai"
    When I click the title of "install"
    Then there is no thumb bar
    And the page keeps a line of room at its foot
    And there should be no page errors

Feature: The thumb bar — a phone's four doors at the foot of the screen

  A phone has no sidebar on screen and no ⌘K, so everything a person does
  most — look at today, see what is owed, find the agent that is waiting on
  them, write a thought down — was a burger, a scroll and a tap away. The
  frame pins a bar to the foot of a phone's screen (`layout.thumbs`, in
  `src/Frame.tsx`) and the plugins that own those four doors put a thumb in
  it: journal's Today, the Now row's own door, chat's Chats, capture's `+`. A desktop has
  the sidebar and the palette and draws no bar.

  @phone
  Scenario: A phone draws the four thumbs at the foot of the screen
    Given I open the outline "house.olai"
    Then the thumb bar holds "Today Now Chats Capture"
    And the thumb bar is a finger's height at the foot of the screen
    And the frame reserves the thumb bar's height under the page
    And there should be no page errors

  Scenario: A desktop draws no thumb bar
    Given I open the outline "house.olai"
    Then there is no thumb bar
    And there should be no page errors

  @phone
  Scenario: Today and Now are one tap away, and the one open is lit
    Given I open the outline "house.olai"
    Then no thumb is current
    When I tap the thumb "Today"
    Then the day open is today
    And the thumb "Today" is current
    And the thumb "Now" is not current
    When I tap the thumb "Now"
    Then the Now page is open from the bar
    And the thumb "Now" is current
    And the thumb "Today" is not current
    And there should be no page errors

  @phone
  Scenario: The Chats thumb opens the drawer on the conversations
    Given I open the outline "house.olai"
    Then the Chats thumb counts nobody
    When I tap the thumb "Chats"
    Then the directory drawer is open with a scrim
    # The thumb lands on the Chats list whether or not a chat is waiting, and
    # the drawer scrolls to it.
    And the caret is on Chats, in view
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
    Then the directory drawer is open with a scrim
    And the caret is on Chats, in view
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
    Then the directory drawer is open with a scrim
    And the caret is on Chats, in view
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

  # A TAP THAT TAKES THE CARET OUT OF A FIELD brings the bar back, and lands
  # on what it touched even where the bar comes back. The focus leaves the
  # field on the tap's way down and the browser asks again what is under the
  # finger on its way up: a bar drawn between the two took the tap from what
  # stood in its strip, and the tap clicked nothing.
  @phone @scratch:good
  Scenario: A tap that takes the caret out of a field lands where the bar comes back
    Given an outline too long for a phone's screen
    And I open the outline "too-long.olai"
    Then the thumb bar is drawn
    When I note which thumb bar is drawn
    And I click the title of "long-row-0"
    Then there is no thumb bar
    When the page is scrolled so the bullet of "long-row-12" stands where the thumb bar was
    Then the bullet of "long-row-12" stands where the thumb bar was, with the caret in a field
    When I tap the bullet of "long-row-12"
    Then the zoomed node is "long-row-12"
    And the thumb bar is drawn
    And the thumb bar is the one drawn before the keyboard went up
    And there should be no page errors

  Scenario: Typing on a desktop leaves the foot of the page as it was
    Given I open the outline "house.olai"
    When I click the title of "install"
    Then there is no thumb bar
    And the page keeps a line of room at its foot
    And there should be no page errors

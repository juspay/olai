Feature: The header names Now, Files and Chats

  Scenario: The header names Now, Files and Chats, and marks the one in front
    Given I open the app
    Then the header names the rooms "Now Files Chats"
    And the room "Now" is marked
    When I open the outline "house.olai"
    Then the room "Files" is marked
    When I open the address "/chats"
    Then the room "Chats" is marked
    And there should be no page errors

  Scenario: A word goes to the page it last showed
    Given I open the outline "house.olai"
    When I press the room "Now"
    And I press the room "Files"
    Then the address is "/house.olai"
    And there should be no page errors

  Scenario: A press on the word in front goes to its list
    Given I open the outline "house.olai"
    When I press the room "Files"
    Then the address is "/files"
    And the Files list is the page
    And there should be no page errors

  Scenario: A reload keeps what each remembers
    Given I open the outline "house.olai"
    When I press the room "Now"
    And I reload the page
    And I press the room "Files"
    Then the address is "/house.olai"
    And there should be no page errors

  Scenario: From a split, a word replaces the whole window
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    Then there are 2 panes
    When I press the room "Now"
    Then there are 1 panes
    And the Now page is drawn
    And there should be no page errors

  Scenario: Each word is a real link
    Given I open the app
    Then the room "Now" links to "/"
    And the room "Files" links to "/files"
    And the room "Chats" links to "/chats"

  @scratch:good @rows-off:now
  Scenario: With Now switched off the header names two
    Given I open the app
    Then the header names the rooms "Files Chats"
    And the room "Files" is marked
    And there should be no page errors

  @scratch:good @rows-off:chat
  Scenario: With chat switched off the header names Now and Files
    Given I open the outline "house.olai"
    Then the header names the rooms "Now Files"
    And the room "Files" is marked
    And there should be no page errors

  @scratch:good @rows-off:sidebar
  Scenario: With the Files plugin switched off the header names Now and Chats
    Given I open the address "/chats"
    Then the header names the rooms "Now Chats"
    And the room "Chats" is marked
    And there should be no page errors

  @scratch:chat
  Scenario: Chats counts the chats that need you
    Given I open the outline "house.olai"
    When I open the node menu of "install"
    And I choose "Start an agent" from the node menu
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    And the room "Chats" waits on 1
    And the room "Chats" is named "Chats, 1 needs you"

  @scratch:good
  Scenario: Beside Now there is no list
    Given I open the app
    Then there is no list column

  @scratch:good
  Scenario: Beside an outline the list is Files
    Given I rewrite "_olai/Inbox.olai" as:
      """
      {"id":"captured","ord":"a0","title":"a line captured earlier"}
      """
    And I open the outline "house.olai"
    Then the column beside the page is the "Files" list
    And the Files list column holds Today, Inbox, the files and Trash
    And the column draws no Now row and no Chats heading

  Scenario: Beside a chat the list is Chats
    Given I open the address "/chat/kitchen"
    Then the column beside the page is the "Chats" list
    And the Chats list is drawn in the column

  Scenario: On /files the list is the page and no column is drawn
    Given I open the address "/files"
    Then the Files list is the page
    And there is no list column

  Scenario: The column keeps its width
    Given I open the outline "house.olai"
    Then the column beside the page is the "Files" list
    And the column has no resize handle or collapse button
    When I press "ControlOrMeta+Backslash"
    Then the column beside the page is the "Files" list
    And the address is "/house.olai"

  Scenario Outline: At <width> the search door overlaps no room word, and each word can be pressed
    Given I open the app
    When the window is <width> by 900
    Then the search door overlaps no room word
    When I press the room "Files"
    Then the room "Files" is marked
    When I press the room "Chats"
    Then the room "Chats" is marked
    When I press the room "Now"
    Then the room "Now" is marked
    And there should be no page errors

    Examples:
      | width |
      | 1024  |
      | 1280  |
      | 1440  |

  Scenario: Cmd + Shift + . steps forward, and , steps back
    Given I open the app
    When I press "ControlOrMeta+Shift+Period"
    Then the room "Files" is marked
    When I press "ControlOrMeta+Shift+Period"
    Then the room "Chats" is marked
    When I press "ControlOrMeta+Shift+Period"
    Then the room "Now" is marked
    When I press "ControlOrMeta+Shift+Comma"
    Then the room "Chats" is marked
    When I press the palette shortcut
    And I type "Keyboard shortcuts" into the palette
    And I press "Enter" in the palette
    Then the shortcuts are showing
    And the shortcuts list "Next of Now, Files and Chats" as "⌘⇧. / Ctrl+⇧."
    And the shortcuts list "Previous of Now, Files and Chats" as "⌘⇧, / Ctrl+⇧,"

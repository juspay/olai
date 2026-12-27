@share-scratch
@scratch:chat
Feature: The dictation key
  `Cmd` + `D` (`Ctrl` + `D` off a Mac) starts and stops dictation in the field
  that holds the caret: the chat box, or an outline row. With the caret in
  neither it does nothing. The palette has the same command, and the shortcut
  list shows the key.

  The browser's recogniser is a scripted stand-in (`../steps/dictation_steps.ts`).

  Background:
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I mark the page

  Scenario: The key starts and stops dictation in the chat box
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I type "note" into the chat
    And I press the dictation key
    Then the microphone in the chat is pressed
    And the caret is in the chat box
    When the recogniser settles on "this down"
    Then the chat input reads "note this down"
    When I press the dictation key
    Then the microphone in the chat is not pressed
    And the recogniser was stopped
    And the page has not reloaded
    And there should be no page errors

  Scenario: The key starts and stops dictation in an outline row
    When I click the title of "hinges"
    And I press the dictation key
    Then the microphone on the page is pressed
    When the recogniser settles on "today"
    Then the row being typed holds "pick the hinges today"
    When I press the dictation key
    Then the microphone on the page is not pressed
    And the title of "hinges" is being typed
    And there should be no page errors

  Scenario: With the caret in no field the key does nothing
    When I press the dictation key
    Then the recogniser was asked nothing
    And there is no microphone on the page
    And the page has not reloaded
    And there should be no page errors

  Scenario: The palette offers the command, and the shortcut list shows the key
    When I press the palette shortcut
    And I type "dictation" into the palette
    Then the palette lists the row "dictation-toggle"
    When I type "keyboard shortcuts" into the palette
    And I choose "Keyboard shortcuts" from the palette
    Then the shortcuts are showing
    And the shortcuts list "Start or stop dictation" as "⌘D / Ctrl+D"
    And there should be no page errors

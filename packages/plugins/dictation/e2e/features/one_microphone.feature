@scratch:chat
Feature: One microphone for the whole tab
  A tab listens in one place at a time: starting in the chat box ends
  listening in an outline row, and the other way round. Switching the
  Dictation plugin off in the **Plugins** panel stops listening and takes the
  buttons away, and leaves the row being typed in as it was.

  The browser's recogniser is a scripted stand-in (`../steps/dictation_steps.ts`).

  Background:
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready

  Scenario: Starting in the chat box ends listening in the outline, and the other way round
    When I click the title of "hinges"
    And I click the microphone on the page
    Then the microphone on the page is pressed
    When I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the caret is in the chat box
    And there is no microphone on the page
    And the recogniser was aborted
    And the recogniser was started 2 times
    When the recogniser settles on "only here"
    Then the chat input reads "only here"
    When I click the title of "order"
    Then the microphone in the chat is not pressed
    When I click the microphone on the page
    Then the microphone on the page is pressed
    And the recogniser was started 3 times
    When the recogniser settles on "in walnut"
    Then the row being typed holds "order the new cabinets in walnut"
    And the chat input reads "only here"
    And there should be no page errors

  Scenario: Switching the plugin off while listening stops it and leaves the row as it was
    When I click the title of "order"
    And I click the microphone on the page
    And the recogniser settles on "today"
    Then the row being typed holds "order the new cabinets today"
    When I open another browser tab
    And I open the plugins panel
    And I switch the plugin "dictation" off
    And I use the original browser tab
    Then there is no microphone on the page
    And there is no microphone in the chat
    And the recogniser was aborted
    And the recogniser is not listening
    And the row being typed holds "order the new cabinets today"
    And the surviving title editor has keyboard focus
    When I use the other browser tab
    And I switch the plugin "dictation" on
    And I use the original browser tab
    Then there is a microphone on the page
    And there is a microphone in the chat
    When I click the microphone on the page
    And the recogniser settles on "at noon"
    Then the row being typed holds "order the new cabinets today at noon"
    When I click away from the editor
    Then "house.olai" holds a node titled "order the new cabinets today at noon"
    And the page has not reloaded
    And there should be no page errors

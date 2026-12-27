@share-scratch
@scratch:chat
Feature: Nothing listens out of sight
  Dictation types only into a field you can see. A page that goes behind
  another tab still keeps the row being typed in, or the chat box, as it was,
  so switching tabs stops listening: no microphone is left listening where no
  button shows it, and coming back finds the field as it was and the
  microphone idle. The keyboard going into a page drawn inside this one, such
  as an HTML file beside the chat, stops it too.

  The browser's recogniser is a scripted stand-in (`../steps/dictation_steps.ts`).

  Background:
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I choose "Open in new tab" from the menu of the outline link "yard.olai"
    And I mark the page

  Scenario: The next-tab key while listening in a row stops listening
    When I click the title of "hinges"
    And I click the microphone on the page
    Then the microphone on the page is pressed
    When the recogniser settles on "in brass"
    Then the row being typed holds "pick the hinges in brass"
    When I press the "next tab" chord
    Then tab 1 is in front
    And the recogniser was aborted
    And the recogniser is not listening
    And no microphone anywhere is pressed
    When I press tab 0
    Then the title of "hinges" is being typed
    And the row being typed holds "pick the hinges in brass"
    And the microphone on the page is not pressed
    And the page has not reloaded
    And there should be no page errors

  Scenario: The next-tab key while listening in the chat box stops listening
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I type "buy" into the chat
    And I click the microphone in the chat
    Then the microphone in the chat is pressed
    When I press the "next tab" chord
    Then tab 1 is in front
    And the recogniser was aborted
    And the recogniser is not listening
    And no microphone anywhere is pressed
    When I press tab 0
    Then the chat input reads "buy"
    And the microphone in the chat is not pressed
    And the page has not reloaded
    And there should be no page errors

  Scenario: A click inside an HTML page beside the chat box stops listening
    Given the vault holds "page.html" saying "<p>Measure the alcove twice.</p>"
    And I open the address "/s/house.olai/page.html"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I type "buy" into the chat
    And I click the microphone in the chat
    Then the microphone in the chat is pressed
    When I click inside the HTML page
    Then the recogniser was aborted
    And the recogniser is not listening
    And no microphone anywhere is pressed
    And the chat input reads "buy"
    And there should be no page errors

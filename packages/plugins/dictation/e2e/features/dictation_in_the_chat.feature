@share-scratch
Feature: Dictating into the chat box
  The chat box has a microphone beside its attach button. Clicking it starts
  the browser's speech recognition, and each phrase the browser settles is
  typed where the caret is. The words not yet settled show beside the button
  and never in the box, and dictation never sends anything: **Send** does.

  The browser's recogniser is a scripted stand-in (`../steps/dictation_steps.ts`):
  no scenario can speak into a microphone.

  Background:
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready

  @scratch:chat
  Scenario: Settled phrases are typed at the caret, and nothing is sent
    Then there is a microphone in the chat
    And the microphone in the chat is not pressed
    When I type "buy milk later" into the chat
    And I put the caret after "buy" in the chat
    And I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the line beside the microphone in the chat reads "Listening…"
    And the caret is in the chat box
    And the recogniser was asked to listen on this computer, in the browser's language
    When the recogniser hears "oat"
    Then the line beside the microphone in the chat reads "oat"
    And the chat input reads "buy milk later"
    When the recogniser settles on "oat"
    Then the chat input reads "buy oat milk later"
    And the line beside the microphone in the chat reads "Listening…"
    When the recogniser settles on "and soy"
    Then the chat input reads "buy oat and soy milk later"
    When I click the microphone in the chat
    Then the microphone in the chat is not pressed
    And the recogniser was stopped
    And the caret is in the chat box
    And I have sent nothing to the chat
    When I send the chat message
    Then the chat shows my message "buy oat and soy milk later"
    And there should be no page errors

  @scratch:chat
  Scenario: A phrase after a space or an opening bracket takes no extra space
    When I type "call (" into the chat
    And I click the microphone in the chat
    And the recogniser settles on "the plumber"
    Then the chat input reads "call (the plumber"
    When the recogniser settles on " today "
    Then the chat input reads "call (the plumber today"
    And there should be no page errors

  @scratch:chat
  Scenario: The microphone puts the caret in the box when it is elsewhere
    When I click the title of "hinges"
    Then the microphone in the chat is not pressed
    When I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the caret is in the chat box
    When the recogniser settles on "hello"
    Then the chat input reads "hello"
    And there should be no page errors

  @scratch:chat
  Scenario: The box letting go of the caret ends listening
    When I click the microphone in the chat
    Then the microphone in the chat is pressed
    When I click the title of "hinges"
    Then the microphone in the chat is not pressed
    And the recogniser was aborted
    And the recogniser is not listening
    And the chat input reads ""
    And there should be no page errors

  @scratch:chat
  Scenario: Shutting the conversation's fold ends listening
    When I click the microphone in the chat
    Then the microphone in the chat is pressed
    When I close the agent fold
    Then there is no microphone in the chat
    And the recogniser was aborted
    And the recogniser is not listening
    And there should be no page errors

  @scratch:chat
  Scenario: The browser ending it leaves the button idle, and nothing restarts it
    When I click the microphone in the chat
    And the recogniser settles on "first"
    And the browser stops listening by itself
    Then the microphone in the chat is not pressed
    And the line beside the microphone in the chat reads ""
    And the recogniser was started 1 time
    And the chat input reads "first"
    When I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the recogniser was started 2 times
    And there should be no page errors

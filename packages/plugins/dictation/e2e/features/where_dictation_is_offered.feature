@share-scratch
@scratch:chat
Feature: Where dictation is offered, as Preferences says it
  The microphone is drawn only where the browser has speech recognition and
  the main pointer is not a finger. **Preferences** has a **Dictation** group
  saying where speech is recognised in this browser, or why nowhere.

  The browser's recogniser is a scripted stand-in (`../steps/dictation_steps.ts`).

  Scenario: Speech recognised on this computer is said in Preferences
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    Then the preferences say speech is recognised "On this computer. Your voice does not leave it."
    And the preferences' switch for the maker's servers is off
    And the browser was asked where it recognises speech
    And there should be no page errors

  Scenario: Preferences says a pack is still to download, and that the maker's servers are off
    Given the browser has to download a speech pack to recognise speech on this computer
    And I open the outline "house.olai"
    Then the preferences say speech is recognised "On this computer, once the browser has downloaded its speech pack."
    And there should be no page errors

  Scenario: Switching the maker's servers on in Preferences changes what it says
    Given the browser recognises speech only on its maker's servers
    And I open the outline "house.olai"
    Then the preferences say speech is recognised "Only on the browser maker's servers (Google for Chrome, Apple for Safari, Microsoft for Edge), which is off until you allow it below."
    When I let this browser send audio to its maker's servers in the preferences
    Then the preferences say speech is recognised "On the browser maker's servers (Google for Chrome, Apple for Safari, Microsoft for Edge)."
    And this browser remembers that it may send audio to its maker's servers
    When I reload the page
    Then the preferences' switch for the maker's servers is on
    And there should be no page errors

  Scenario: A browser with no speech recognition has no microphone anywhere
    Given the browser has no speech recognition
    And I open the outline "house.olai"
    And I mark the page
    Then the preferences say speech is recognised "Nowhere: this browser has no speech recognition, so there is no microphone button."
    When I press Escape on the preferences
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    Then the chat input takes typing
    And there is no microphone in the chat
    When I click the title of "hinges"
    Then the title of "hinges" is being typed
    And there is no microphone on the page
    When I click away from the editor
    And I press the palette shortcut
    And I type "dictation" into the palette
    Then the palette lists no row "dictation-toggle"
    And there should be no page errors

  @phone
  Scenario: A phone has no microphone of olai's: its keyboard has one
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    Then the chat input takes typing
    And there is no microphone in the chat
    When I tap the title of "hinges"
    Then the title of "hinges" is being typed
    And there is no microphone on the page
    And the recogniser was asked nothing
    And the preferences say speech is recognised "Nowhere: on a touch screen, use your keyboard's own microphone key instead."
    And there should be no page errors

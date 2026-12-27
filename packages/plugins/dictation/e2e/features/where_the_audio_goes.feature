@share-scratch
@scratch:chat
Feature: Where the audio goes, and what a refusal says
  olai asks the browser to recognise speech on this computer. Where the
  browser has to download a speech pack first, the button says so and offers
  **Download**. Where it can only send audio to its maker's servers, nothing
  starts until you click **Allow**, which this browser remembers and which is
  the same switch as the one in **Preferences**. A refusal is one sentence
  beside the button, cleared by the next start.

  The browser's recogniser is a scripted stand-in (`../steps/dictation_steps.ts`).

  Scenario: A speech pack is downloaded once, then speech stays on this computer
    Given the browser has to download a speech pack to recognise speech on this computer
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I click the microphone in the chat
    Then the line beside the microphone in the chat reads "This browser has to download a speech pack once to recognise speech on this computer."
    And the microphone in the chat is not pressed
    And the recogniser was started 0 times
    When I click "Download" beside the microphone in the chat
    Then the microphone in the chat is pressed
    And the browser was asked to download its speech pack 1 time
    And the recogniser was asked to listen on this computer, in the browser's language
    When I click the microphone in the chat
    Then the microphone in the chat is not pressed
    When I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the recogniser was started 2 times
    And the browser was asked to download its speech pack 1 time
    And there should be no page errors

  Scenario: A speech pack still downloading is said, and starts nothing
    Given the browser is downloading its speech pack
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I click the microphone in the chat
    Then the line beside the microphone in the chat says "still downloading its speech pack"
    And the microphone in the chat is not pressed
    And the recogniser was started 0 times
    And the browser was asked to download its speech pack 0 times
    And there should be no page errors

  Scenario: Speech only on the maker's servers waits for Allow, which this browser remembers
    Given the browser recognises speech only on its maker's servers
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I click the microphone in the chat
    Then the line beside the microphone in the chat says "(Google for Chrome, Apple for Safari, Microsoft for Edge), so your voice would leave this computer."
    And the microphone in the chat is not pressed
    And the recogniser was started 0 times
    When I click "Allow" beside the microphone in the chat
    Then the microphone in the chat is pressed
    And the recogniser was asked to listen without keeping the audio on this computer
    And this browser remembers that it may send audio to its maker's servers
    And the preferences' switch for the maker's servers is on
    When I reload the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the recogniser was asked to listen without keeping the audio on this computer
    And there should be no page errors

  Scenario: With the maker's servers allowed, a browser that can work on this computer still does
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I mark the page
    When I let this browser send audio to its maker's servers in the preferences
    And I press Escape on the preferences
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the recogniser was asked to listen on this computer, in the browser's language
    And there should be no page errors

  Scenario: The longest sentence beside the microphone keeps Allow and Send inside a narrow chat box
    Given the browser recognises speech only on its maker's servers
    And the window is 800 by 760
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I click the microphone in the chat
    Then the line beside the microphone in the chat says "so your voice would leave this computer."
    And the line beside the microphone in the chat, "Allow" and "Send" lie whole inside the chat box
    And there should be no page errors

  Scenario: Safari's way, with no on-device recogniser, waits for Allow too
    Given the browser recognises speech the way Safari does
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I click the microphone in the chat
    Then the line beside the microphone in the chat says "so your voice would leave this computer."
    And the recogniser was started 0 times
    When I click "Allow" beside the microphone in the chat
    Then the microphone in the chat is pressed
    And the recogniser was asked to listen without keeping the audio on this computer
    And there should be no page errors

  Scenario: The switch in Preferences lets a click start on the maker's servers at once
    Given the browser recognises speech only on its maker's servers
    And I open the outline "house.olai"
    And I mark the page
    When I let this browser send audio to its maker's servers in the preferences
    And I press Escape on the preferences
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the recogniser was asked to listen without keeping the audio on this computer
    And there should be no page errors

  Scenario Outline: A refusal of "<code>" says why beside the button, until the next start
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I click the microphone in the chat
    And the recogniser refuses with "<code>"
    Then the microphone in the chat is not pressed
    And the line beside the microphone in the chat says "<said>"
    When I click the microphone in the chat
    Then the microphone in the chat is pressed
    And the line beside the microphone in the chat reads "Listening…"
    And there should be no page errors

    Examples:
      | code                   | said                                                                          |
      | not-allowed            | The microphone is blocked for this site. Allow it from the icon at the left of the address bar. |
      | service-not-allowed    | The microphone is blocked for this site.                                      |
      | audio-capture          | No microphone was found.                                                      |
      | network                | The browser couldn't reach its speech service.                                |
      | language-not-supported | This browser can't recognise speech in                                        |

  Scenario Outline: "<code>" goes quietly back to idle
    Given the browser recognises speech on this computer
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I click the microphone in the chat
    And the recogniser refuses with "<code>"
    Then the microphone in the chat is not pressed
    And the line beside the microphone in the chat reads ""
    And there should be no page errors

    Examples:
      | code     |
      | no-speech |
      | aborted   |

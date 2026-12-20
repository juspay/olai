Feature: Mail and Calendar from Google on the Now page, on a phone

  On a phone the plugins panel opens from the drawer, and the updated page's
  widget and **Also waiting** fit inside the screen.

  @phone @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: On a phone, the update's widget and Also waiting fit the screen
    Given the fake calendar holds today's events
    And the agent answers Now with the Google recording "google-on-now"
    And I open the app
    When I tap the burger
    And I open the plugins panel
    And I press Connect in the Google row
    And I close the plugins panel
    And the Google setting "now" is "yes"
    And I open the address "/"
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And widget 1 on Now holds "worktop quote, fitting with the joiner"
    And Now's frame counts "Mail: 1 waiting; Calendar: 1 waiting" under "Also waiting"
    And nothing on Now runs past its box
    And there should be no page errors

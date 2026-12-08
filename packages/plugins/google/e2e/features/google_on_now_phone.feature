Feature: Mail and Calendar from Google on the Now page, on a phone

  On a phone the plugins panel opens from the drawer, and Now's lists are
  cards one above the other.

  @phone @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: On a phone, Now's lists are one above the other
    Given the fake calendar holds today's events
    And the Google setting "now" is "yes"
    And I open the app
    When I tap the burger
    And I open the plugins panel
    And I press Connect in the Google row
    And I close the plugins panel
    And I open the address "/"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And Now's lists stand one above the other
    And there should be no page errors

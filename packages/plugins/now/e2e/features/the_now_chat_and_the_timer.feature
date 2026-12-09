@scratch:now @rows-on:google @google:granted @google-doors
Feature: No update starts in a turn of the person's, and Refresh is not held
  An update waits while the Now chat is in a turn, and Refresh says so. A turn of
  the person's starts no update for two quiet minutes, and Refresh updates at once.
  What the chat does to a mail is in the next update's list.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    And I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And I close the plugins panel

  Scenario: Refresh during the person's turn says to wait, and in the quiet it updates
    Given the Google setting "now" is "yes"
    And the agent answers Now with "one-list"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I ask the Now chat "slow"
    Then the Now chat is working
    When I refresh Now
    Then the Now page refuses with "The Now chat is in the middle of a turn; try again once it has finished."
    When the turn ends
    Then Now's line does not say "The Now chat is in the middle of a turn"
    When I refresh Now
    Then Now's standing says "Updated"
    And the agent was asked to update Now 2 times
    And there should be no page errors

  Scenario: After the chat archives a mail, the next update is handed the list without it
    Given the Google setting "now" is "yes"
    And the agent answers Now with "one-list"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I ask the Now chat "olai google_mail_archive {\"thread\":\"t-quote\"}"
    Then the Now chat's last tool call "completed"
    When I refresh Now
    Then the agent's newest update lists "kitchen plans" under "Mail"
    And the agent's newest update does not hold "worktop quote"
    And there should be no page errors

  Scenario: An update after the person's own turn still changes no note and no mail
    Given the Google setting "now" is "yes"
    And the agent answers Now with "one-list"
    And the agent's update also calls "[{\"tool\":\"markdown_edit\",\"args\":{\"file\":\"cabinets.md\",\"old\":\"the corner one has to be a carousel\",\"new\":\"the corner one has to be a carousel, and the joiner checks it\"}},{\"tool\":\"google_mail_archive\",\"args\":{\"thread\":\"t-quote\"}}]"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update was refused "markdown_edit"
    And the agent's newest update was refused "google_mail_archive"
    When I ask the Now chat "passage cabinets.md from the corner one has to be a carousel to the corner one has to be a carousel, and the joiner checks it"
    Then the Now chat's last tool call "completed"
    When I refresh Now
    Then Now's standing says "Updated"
    And the agent's newest update was refused "markdown_edit"
    And the agent's newest update was refused "google_mail_archive"
    And there should be no page errors

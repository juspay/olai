@scratch:standing
Feature: A standing run reads and changes nothing
  The run's chat keeps only standing's own report tool among the tools that
  change things. Listing the instructions is allowed; an edit of a document and
  a new row are each refused, and the files stay as they were.

  Scenario: A run may list the instructions, and its edit of a document and its new row are both refused
    Given "plants" in "house.olai" runs every day half a day from now
    And the standing agent also tries "[{\"tool\":\"standing_list\"},{\"tool\":\"markdown_edit\",\"args\":{\"file\":\"pantry.md\",\"old\":\"rice\",\"new\":\"basmati rice\"}},{\"tool\":\"outlines_add\",\"args\":{\"parent\":\"garden\",\"title\":\"buy compost\"}}]"
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the standing agent was asked 1 time
    And the standing agent's newest run was refused "markdown_edit, outlines_add"
    And the runs under "plants" in "house.olai" are "done"
    And the served file "pantry.md" is as the scenario found it
    And "house.olai" holds only the rows "garden, tomatoes, shed, plants, chores, bins, recycling, pantry-list" besides its runs
    And there should be no page errors

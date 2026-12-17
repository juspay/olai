Feature: The Files page

  Scenario: /files lists Today, Inbox, the files, the olai group, Plugins and Trash, in that order
    Given I open the address "/files"
    Then the Files page lists Today, Inbox, the files, the olai group, Plugins and Trash in that order

  Scenario: Pressing a file opens it and Back returns to /files
    Given I open the address "/files"
    When I press the file "house.olai" in the Files page
    Then the address is "/house.olai"
    When I go back
    Then the address is "/files"

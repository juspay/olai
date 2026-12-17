Feature: The Files page

  @scratch:good
  Scenario: /files lists Today, Inbox, the files, the olai group, Plugins and Trash, in that order
    Given I rewrite "_olai/Inbox.olai" as:
      """
      {"id":"captured","ord":"a0","title":"a line captured earlier"}
      """
    And I open the address "/files"
    Then the Files page lists Today, Inbox, the files, the olai group, Plugins and Trash in that order

  @scratch:good
  Scenario: Pressing a file opens it and Back returns to /files
    Given I open the address "/files"
    When I press the file "house.olai" in the Files page
    Then the address is "/house.olai"
    When I go back
    Then the address is "/files"

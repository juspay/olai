Feature: The Files list reads in one order, and its buttons wait for a pointer
  The Files list reads Today, the inbox, the files, then the plugins, with
  Trash pinned at the foot. Plugins is a list a person goes to on purpose, so
  it stands below the files, and a section a plugin adds without saying where
  stands above them.

  Every `+` and chevron in the list is drawn while the pointer is in the list
  or the keyboard is on it, and always on a touch screen. At rest the list is
  names and counts.

  @corpus:good
  Scenario: On a desktop the Files list reads in order
    Given I open the outline "house.olai"
    Then the sidebar reads, top to bottom:
      | Today   |
      | Files   |
      | Plugins |
      | Trash   |
    And there should be no page errors

  @corpus:good @phone
  Scenario: The Files page reads in the same order
    Given I open the outline "house.olai"
    When I open the address "/files"
    Then the sidebar reads, top to bottom:
      | Today   |
      | Files   |
      | Plugins |
      | Trash   |
    And there should be no page errors

  @scratch:chat
  Scenario: A chat waiting on you is counted beside the Chats heading
    Given I open the outline "house.olai"
    When I open the node menu of "install"
    And I choose "Start an agent" from the node menu
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    When I open the address "/chats"
    Then the Chats count reads "1 needs you"
    And the Chats row "install" has 1 waiting questions
    And I open the address "/files"
    And the sidebar reads, top to bottom:
      | Today   |
      | Files   |
      | Plugins |
      | Trash   |
    And there should be no page errors

  @scratch:good
  Scenario: With the directory's plugins off, the Files list keeps its order
    Given I open the outline "house.olai"
    Then the sidebar reads, top to bottom:
      | Today   |
      | Files   |
      | Plugins |
      | Trash   |
    When I open the plugins panel
    And I switch the plugin "vault-plugins" off
    And I close the plugins panel
    Then the sidebar draws no "Plugins"
    And the sidebar reads, top to bottom:
      | Today |
      | Files |
      | Trash |
    And there should be no page errors

  @corpus:good
  Scenario Outline: The "<control>" button waits for a pointer, and the keyboard reaches it
    Given I open the outline "house.olai"
    When the pointer is away from the controls
    Then the sidebar's "<control>" control is not drawn
    When the pointer is in the sidebar
    Then the sidebar's "<control>" control is drawn
    When the pointer is away from the controls
    And I Tab to the sidebar's "<control>" control
    Then the sidebar's "<control>" control has the keyboard, and is drawn
    And there should be no page errors

    Examples:
      | control                 |
      | New outline or document |
      | Show month              |
      | New plugin              |

  @corpus:good @phone
  Scenario: A wide touch screen draws the list's buttons at rest
    Given I open the outline "house.olai"
    When I widen the window to a desk
    Then the sidebar's "New outline or document" control is drawn
    And the sidebar's "Show month" control is drawn
    And there should be no page errors

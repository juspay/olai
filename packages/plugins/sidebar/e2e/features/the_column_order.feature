Feature: The sidebar reads in one order, and its buttons wait for a pointer
  The column reads where to go (Agenda, Today, the inbox), then your
  conversations, then your own things (the pinned pages, then the files),
  then the plugins, with Trash pinned at the foot. Chats stands above the
  pinned pages and the files, because the chats are what a person comes back
  to; Plugins is a list a person goes to on purpose, so it stands below the
  files, and a section a plugin adds without saying where stands above them.

  Every `+` and chevron in the column is drawn while the pointer is in the
  column or the keyboard is on it, and always on a touch screen. At rest the
  column is names and counts.

  @corpus:good
  Scenario: On a desktop the chats come before the files, and the plugins last
    Given I open the outline "house.olai"
    Then the sidebar reads, top to bottom:
      | Agenda  |
      | Today   |
      | Chats   |
      | Files   |
      | Plugins |
      | Trash   |
    And there should be no page errors

  # The drawer's list scrolls under its foot, and Trash is pinned in that foot:
  # it reads last because it is in the foot, below where the list ends,
  # however far the list runs past the screen.
  @corpus:good @phone
  Scenario: The phone's drawer reads in the same order
    Given I open the outline "house.olai"
    When I tap the burger
    Then the sidebar reads, top to bottom:
      | Agenda  |
      | Today   |
      | Chats   |
      | Files   |
      | Plugins |
      | Trash   |
    And there should be no page errors

  @scratch:good
  Scenario: The inbox stands above the chats, and the pinned pages below them
    Given I open the outline "house.olai"
    And the directory has the pins:
      | /zoom/#order |
    When I press the palette shortcut
    And I capture "call the joiner" from the palette
    And I close the palette
    Then the sidebar reads, top to bottom:
      | Agenda  |
      | Today   |
      | Inbox   |
      | Chats   |
      | Pinned  |
      | Files   |
      | Plugins |
    And there should be no page errors

  # A chat waiting on a person is said beside the Chats heading, by the count
  # that leads to it — there is no second section for it, and the list itself
  # does not move: the row keeps its place among the chats, above the files.
  @scratch:chat
  Scenario: A chat waiting on you is counted beside the heading, and Chats stays above the files
    Given I open the outline "house.olai"
    When I open the node menu of "install"
    And I choose "Start an agent" from the node menu
    And the node agent's fold is ready
    And I ask the agent "ask"
    Then the chat shows a question
    And the Chats count reads "1 needs you"
    And the Chats row "install" has 1 waiting questions
    And the sidebar reads, top to bottom:
      | Agenda |
      | Chats  |
      | Files  |
    And there should be no page errors

  # Chats and Plugins hold their places when the other is gone.
  @scratch:good
  Scenario: With chat off, or with the directory's plugins off, what remains keeps its order
    Given I open the outline "house.olai"
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the sidebar draws no "Chats"
    And the sidebar reads, top to bottom:
      | Agenda  |
      | Files   |
      | Plugins |
      | Trash   |
    When I open the plugins panel
    And I switch the plugin "chat" on
    And I switch the plugin "vault-plugins" off
    And I close the plugins panel
    Then the sidebar draws no "Plugins"
    And the sidebar reads, top to bottom:
      | Agenda |
      | Chats  |
      | Files  |
      | Trash  |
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
      | New chat                |
      | New plugin              |

  @corpus:good @phone
  Scenario: A wide touch screen draws the column's buttons at rest
    Given I open the outline "house.olai"
    When I widen the window to a desk
    Then the sidebar's "New outline or document" control is drawn
    And the sidebar's "Show month" control is drawn
    And the sidebar's "New chat" control is drawn
    And there should be no page errors

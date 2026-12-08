@scratch:empty
Feature: A new vault can become useful through the browser

  Scenario: The first sidebar outline lands after plugins start over an empty directory
    # The harness normally seeds Settings.olai before boot. Remove it while
    # stopped so this serve actually starts with no claimed files.
    Given the server stops
    And the served directory holds no file at all
    When the server starts again on the same port
    And I open the app
    And I open the plugins panel
    Then the plugin "outline-olai" is running
    When I close the plugins panel
    And I mark the page
    And I create the outline "sdf" from the sidebar
    Then the file "sdf.olai" has been created
    And the address is "/sdf.olai"
    And the outline list links to "sdf.olai"
    And the page has not reloaded
    When I reload the page
    Then the outline list links to "sdf.olai"
    And there should be no page errors

  Scenario: An empty directory opens on Now, and the + under Files makes the first outline
    # Nothing is waiting in a directory with nothing in it, so olai opens on
    # Now, and the first outline starts where every outline does: the
    # sidebar's `+` › New outline.
    Given the served directory holds no file at all
    And I open the app
    Then Now says "Nothing needs you right now."
    When I mark the page
    And I open the new outline box
    Then the new outline box has the caret
    When I type "first"
    And I press "Enter"
    Then the address is "/first.olai"
    And the outline list links to "first.olai"
    And the page has not reloaded
    And there should be no page errors

  Scenario: With the sidebar collapsed to its rail, the first outline starts from the column
    Given the served directory holds no file at all
    And I open the app
    When I collapse the sidebar
    And I expand the sidebar from the rail
    And I open the new outline box
    Then the sidebar is open with the new outline box in it
    And the new outline box has the caret
    And there should be no page errors

  @phone
  Scenario: On a phone, the first outline starts from the drawer
    # The `+` under Files lives in the sidebar, which on a phone is a drawer
    # that starts shut.
    Given the served directory holds no file at all
    And I open the app
    When I tap the burger
    And I open the new outline box
    Then the sidebar is open with the new outline box in it
    And the new outline box has the caret
    When I type "from-the-phone"
    And I press "Enter"
    Then the address is "/from-the-phone.olai"
    And there should be no page errors

  Scenario: Create the first outline, write its first row, and return after reload
    Given I open the app
    And I mark the page
    When I create the outline "first.olai" from the sidebar
    Then the address is "/first.olai"
    When I start the first line
    And I type "the first task in this vault"
    And I click away from the editor
    Then "first.olai" holds a node titled "the first task in this vault"
    And the page has not reloaded
    When I reload the page
    Then the outline list links to "first.olai"
    And the node titled "the first task in this vault" is shown
    And there should be no page errors

  Scenario: Create and edit a document before the vault has any outline
    Given I open the app
    And I mark the page
    When I create the document "first.md" from the sidebar
    Then the address is "/first.md"
    When I retype the document as:
      """
      **the first document in this vault**
      """
    And I save the document
    Then the document renders bold text "the first document in this vault"
    And the page has not reloaded
    When I reload the page
    Then the document renders bold text "the first document in this vault"
    And there should be no page errors

  Scenario: The first externally added outline appears without reloading the empty vault
    Given I open the app
    And I mark the page
    When I rewrite "arrival.olai" as:
      """
      {"id":"arrival","ord":"a0","title":"the first external row"}
      """
    Then the outline list links to "arrival.olai"
    When I click the outline "arrival.olai"
    Then the node "arrival" is shown
    When I click the title of "arrival"
    And I select all and type "edited after first arrival"
    And I press "Enter"
    And I press "Escape"
    Then "arrival.olai" holds a node titled "edited after first arrival"
    When I remove the served file "arrival.olai"
    And I create the outline "replacement.olai" from the sidebar
    And I start the first line
    And I type "a fresh start"
    And I click away from the editor
    Then "replacement.olai" holds a node titled "a fresh start"
    And the page has not reloaded
    And there should be no page errors

Feature: olai opens on Now
  The front page is Now: what is waiting on you, gathered from your plugins
  and updated by an agent you pick. Every way home lands there, and the window
  reads `Now`. Switched off, the front page is the first outline again, with
  no reload; `/?q=…` and `/#<id>` stay the first outline's whichever plugin
  draws `/`.

  @corpus:reader @shipped-build
  Scenario: Opening the app shows Now, asking for an agent and drawing no list
    Given I open the app
    Then the Now page is drawn
    And the Now agent line reads "pick"
    And Now shows no widget
    And Now's frame has no "Also waiting"
    And the address is "/"
    And the document is titled "Now" before the app's name
    And the header's first room is Now
    And there should be no page errors

  @corpus:good
  Scenario: Go to Now lands on Now
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "go to now" into the palette
    Then the palette's "Go to Now" row hints "The front page"
    When I choose "Go to Now" from the palette
    Then the address is "/"
    And the Now page is drawn
    And the document is titled "Now" before the app's name
    And there should be no page errors

  @corpus:good
  Scenario: A page that is not found goes home to Now
    Given I open the address "/nothing-here.olai"
    Then the empty page says "Page not found"
    When I press Go home on the empty page
    Then the address is "/"
    And the Now page is drawn
    And there should be no page errors

  @corpus:good
  Scenario: A filtered front page and a link to a row stay the first outline's
    Given I open the address "/?q=backlog"
    Then the node "catch-up" is shown
    And the Now page is not drawn
    When I open the address "/#kitchen"
    Then the node "kitchen" is shown
    And the Now page is not drawn
    And there should be no page errors

  @scratch:good
  Scenario: Switched off, the front page is the first outline with no reload; on again, Now
    Given I open the app
    And the Now page is drawn
    And I mark the page
    When I open the plugins panel
    And I switch the plugin "now" off
    And I close the plugins panel
    Then the Now page is not drawn
    And the tree is shown
    And the header has no Now room
    When I press the palette shortcut
    And I type "go to now" into the palette
    Then the palette does not offer "Go to Now"
    When I press "Escape"
    And I open the plugins panel
    And I switch the plugin "now" on
    And I close the plugins panel
    Then the Now page is drawn
    And the header's first room is Now
    And the page has not reloaded
    And there should be no page errors

  @scratch:good
  Scenario: A settings row filed under the word the plugin had still switches Now off, and the panel switches it back on
    Given the settings file holds a row "dashboard" switched off
    And I open the app
    Then the Now page is not drawn
    And the tree is shown
    When I open the plugins panel
    And I switch the plugin "now" on
    And I close the plugins panel
    Then the Now page is drawn
    And the settings file still holds one row titled "dashboard" switched on
    And there should be no page errors

  @corpus:reader @phone
  Scenario: On a phone, Now is the page olai opens on
    Given I open the app
    Then the Now page is drawn
    And the Now agent line reads "pick"
    And there should be no page errors

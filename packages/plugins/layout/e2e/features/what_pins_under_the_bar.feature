Feature: What pins under the bar
  On a desktop and on a phone, the header is the one band above a page.
  Everything a page pins (a section heading, a node's head, a menu, a tip)
  clears the bar's bottom edge and nothing more.

  @corpus:good
  Scenario: A section pins below the bar
    Given I open the outline "house.olai"
    And I show the done nodes
    And the window is shorter than the page
    And I read the outline with Notes on "open"
    When I scroll to the end of the outline
    Then the section heading of "kitchen" is pinned under the main-column chrome
    And there should be no page errors

  @corpus:good
  Scenario: A heading jump clears the bar
    Given I open the document "kitchen-sink.md"
    When I follow the contents line "Lists"
    Then the heading "Lists" lands just below the bar
    And there should be no page errors

  @corpus:good
  Scenario: Split panes fill the remaining viewport
    Given I open the outline "house.olai"
    When I alt-click the zoom of "install"
    Then there are 2 panes
    And the split fills the viewport below the bar
    And there should be no page errors

  @corpus:good @phone
  Scenario: Phone sections reserve only the header
    Given I open the outline "house.olai"
    And I show the done nodes
    And the window is shorter than the page
    And I read the outline with Notes on "open"
    When I scroll to the end of the outline
    Then the main-column reserve equals the visible chrome
    And the section heading of "kitchen" is pinned under the main-column chrome
    And there should be no page errors

  @agent-review @scratch:chat
  Scenario: A long chat page keeps the header reachable
    # A narrow desktop keeps the conversation under its row rather than in the
    # wide margin, so the page itself is long enough to scroll.
    When I narrow the window
    And I open the plain node composer for "install"
    And I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    And the agent is idle
    When I ask for a tall page answer
    Then the agent is idle
    And the page transcript is unbounded and its composer is on screen
    When I scroll to the bottom of the page
    Then the page is at the bottom
    And the app header is at the top of the viewport
    And there should be no page errors

  @scratch:good
  Scenario: A split outline section pins at its own scrollport
    Given a long outline for pinned chrome
    And I open the outline "pinned-chrome.olai"
    When I alt-click the zoom of "pinned-root"
    Then there are 2 panes
    When I scroll pane 0 to its middle
    Then pane 0 pins its section heading to its scrollport
    And there should be no page errors

  @scratch:good
  Scenario: A split node header pins at its own scrollport
    Given a long outline for pinned chrome
    And I open the outline "pinned-chrome.olai"
    When I alt-click the zoom of "pinned-root"
    Then there are 2 panes
    When I scroll pane 1 to its middle
    Then pane 1 pins its node heading to its scrollport
    And there should be no page errors

  @scratch:good
  Scenario: A lone node header pins below the bar
    Given a long outline for pinned chrome
    And I open the node "pinned-root"
    And the window is shorter than the page
    When I scroll to the bottom of the page
    Then the lone node header pins below the bar
    And there should be no page errors

  @scratch:good
  Scenario: An upward menu on a scrolled lone page clears the bar
    Given a long outline for pinned chrome
    And I open the outline "pinned-chrome.olai"
    And the window is shorter than the page
    When I position reading row 20 for an upward menu in pane 0
    Then the upward menu of reading row 20 in pane 0 clears the bar and uses the viewport reserve
    And there should be no page errors

  @scratch:good
  Scenario: An upward menu escapes a split pane's local chrome offset
    Given a long outline for pinned chrome
    And I open the outline "pinned-chrome.olai"
    And the window is shorter than the page
    When I alt-click the zoom of "pinned-root"
    Then there are 2 panes
    When I position reading row 20 for an upward menu in pane 0
    Then the upward menu of reading row 20 in pane 0 clears the bar and uses the viewport reserve
    And there should be no page errors

  @scratch:good
  Scenario: A lifted tip below the bar respects its floor
    Given a long blocked heading for a lifted tip
    And I open the outline "pinned-tip.olai"
    And the window is shorter than the page
    When I hover the blocked heading just below the bar
    Then the lifted tip stays below the bar
    And there should be no page errors

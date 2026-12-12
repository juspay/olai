Feature: A menu at a point opens from the keyboard
  The tab strip's menu and a link's menu are Kobalte dropdowns anchored at a
  point rather than at a trigger. A right-click opens one with the mouse; the
  keyboard's context-menu key opens the same menu at the focused tab or link,
  and the first entry takes the caret.

  The two keyboard cases press the context-menu key. Chromium on macOS sends
  no `contextmenu` for that key — the Mac's own menu takes it — so those two
  cannot pass on a Mac; the suite's Linux lane is where they run.

  Background:
    Given I open the outline "house.olai"

  Scenario: The tab menu opens from the keyboard, and Enter at once duplicates the tab
    # The context-menu key is the keyboard's right-click. Its `contextmenu`
    # is the one that carries no button (`button` −1, where the mouse's
    # right-click says 2), and that is the only fact the menu needs to know
    # the caret belongs on the first entry.
    When I open the menu of tab 0 with the keyboard
    Then the tab menu's "Duplicate tab" has the caret
    When I press "Enter"
    Then there are 2 tabs
    And the tab menu is shut
    And there should be no page errors

  Scenario: The tab menu opened with the mouse leaves the caret on the panel
    When I open the menu of tab 0
    Then no entry of the tab menu has the caret
    When I press "Escape"
    Then the tab menu is shut

  Scenario: The link menu opens from the keyboard, and Enter at once opens the link
    When I open the menu of the outline link "garden.olai" with the keyboard
    Then the link menu's "Open" has the caret
    When I press "Enter"
    Then the address is "/garden.olai"
    And there should be no page errors

  Scenario: The link menu opened with the mouse leaves the caret on the panel
    When I open the menu of the outline link "garden.olai"
    Then no entry of the link menu has the caret
    When I press "Escape"
    Then the link menu is shut

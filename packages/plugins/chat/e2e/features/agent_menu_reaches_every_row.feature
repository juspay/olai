Feature: The agent menu shows every engine it offers
  An agent menu that opens upward is placed from the top of the window, and
  olai's header stands over that edge. The list is capped to the room left
  below the header, so no row is drawn where nothing can reach it.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @codex @antigravity @fetch:opencode @scratch:chat
  Scenario: In a short window, every agent the menu offers can be seen and pressed
    # Four engines — two here, two to fetch — make a menu taller than the room
    # under the pill, so it flips above it: the shape a header used to take the
    # first row from.
    When I resize the split window to 1440 by 300
    And I press the agent start pill on "kitchen"
    Then the agent menu row for "claude" stands "here"
    And the agent menu row for "opencode" stands "to-fetch"
    And every agent the agent menu offers is on screen

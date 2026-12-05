@scratch:good
Feature: New-file forms keep the next filename while an earlier write is pending
  # ONE PANE'S HISTORY, walked inside the tab in front: the pane moves by
  # reading on (a zoom), so Back has an entry in this tab to go back to.
  Scenario Outline: Browser Back during creation keeps the restored history entry
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I zoom into the node "kitchen"
    And I open the new <kind> box
    And I fill the new <kind> box with "created.<suffix>"
    And I hold incoming updates to the original browser tab
    And I submit the new <kind> box while updates are delayed
    And I go back
    And I release incoming updates to the original browser tab
    Then the new <kind> box is gone
    And the address is "/house.olai"
    # The answer arrived after the pane had moved, so it opens nothing: not
    # over the page Back restored, and not in a tab of its own either.
    And there is 1 tab
    And the file "created.<suffix>" has been created
    And there should be no page errors

    Examples:
      | kind     | suffix |
      | outline  | olai   |
      | document | md     |

  # The same answer arriving late with nobody having moved: the new file is a
  # place, so it opens in a tab of its own and the tab it was made from keeps
  # its page.
  Scenario Outline: A late creation response with nothing moved opens the new file in a tab of its own
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I open the new <kind> box
    And I fill the new <kind> box with "created.<suffix>"
    And I hold incoming updates to the original browser tab
    And I submit the new <kind> box while updates are delayed
    Then there is 1 tab
    When I release incoming updates to the original browser tab
    Then the new <kind> box is gone
    And the address is "/created.<suffix>"
    And there are 2 tabs
    And tab 1 is in front
    When I press tab 0
    Then the address is "/house.olai"
    And there should be no page errors

    Examples:
      | kind     | suffix |
      | outline  | olai   |
      | document | md     |

  Scenario Outline: Closing the initiating pane does not redirect its surviving neighbor
    Given incoming updates to this browser tab can be held
    And I open the address "/s/house.olai/garden.olai"
    When I focus pane 0
    And I open the new <kind> box
    And I fill the new <kind> box with "created.<suffix>"
    And I hold incoming updates to the original browser tab
    And I submit the new <kind> box while updates are delayed
    And I close the focused pane
    And I release incoming updates to the original browser tab
    Then the new <kind> box is gone
    And the address is "/garden.olai"
    And the file "created.<suffix>" has been created
    And there should be no page errors

    Examples:
      | kind     | suffix |
      | outline  | olai   |
      | document | md     |

  Scenario: A document created after leaving opens for reading on a later visit
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I open the new document box
    And I fill the new document box with "created.md"
    And I hold incoming updates to the original browser tab
    And I submit the new document box while updates are delayed
    And I follow the outline "garden.olai" while updates are delayed
    And I release incoming updates to the original browser tab
    Then the new document box is gone
    And the address is "/garden.olai"
    And the file "created.md" has been created
    When I click the document "created.md"
    Then the document open is "created.md"
    And the document editor is gone
    When I start editing the document
    Then the document editor is open
    And there should be no page errors

  Scenario Outline: A late creation response does not take the newly focused pane
    Given incoming updates to this browser tab can be held
    And I open the address "/s/house.olai/garden.olai"
    When I focus pane 0
    And I open the new <kind> box
    And I fill the new <kind> box with "created.<suffix>"
    And I hold incoming updates to the original browser tab
    And I submit the new <kind> box while updates are delayed
    And I focus pane 1
    And I release incoming updates to the original browser tab
    Then the new <kind> box is gone
    And pane 1 is focused
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/garden.olai"
    And the file "created.<suffix>" has been created
    And there should be no page errors

    Examples:
      | kind     | suffix |
      | outline  | olai   |
      | document | md     |

  Scenario: A late outline creation response does not replace explicit navigation
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I open the new outline box
    And I fill the new outline box with "created.olai"
    And I hold incoming updates to the original browser tab
    And I submit the new outline box while updates are delayed
    And I follow the outline "garden.olai" while updates are delayed
    And I release incoming updates to the original browser tab
    Then the new outline box is gone
    And the address is "/garden.olai"
    And the file "created.olai" has been created
    And there should be no page errors

  Scenario Outline: A late refusal does not annotate the corrected filename
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I open the new <kind> box
    And I fill the new <kind> box with "<existing>"
    And I hold incoming updates to the original browser tab
    And I submit the new <kind> box while updates are delayed
    And I fill the new <kind> box with "corrected.<suffix>"
    And I release incoming updates to the original browser tab
    Then the new <kind> box is ready
    And the new <kind> box still holds "corrected.<suffix>"
    And the new <kind> box has no refusal
    When I submit the new <kind> box while updates are delayed
    Then the address is "/corrected.<suffix>"
    And the new <kind> box is gone
    And there should be no page errors

    Examples:
      | kind     | suffix | existing    |
      | outline  | olai   | house.olai  |
      | document | md     | finishes.md |

  Scenario Outline: Dismissing and reopening the form makes a new draft
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I open the new <kind> box
    And I fill the new <kind> box with "first.<suffix>"
    And I hold incoming updates to the original browser tab
    And I submit the new <kind> box while updates are delayed
    And I press "Escape" without waiting
    Then the new <kind> box is gone
    When I open the new <kind> box
    And I fill the new <kind> box with "second.<suffix>"
    And I release incoming updates to the original browser tab
    Then the new <kind> box is ready
    And the new <kind> box still holds "second.<suffix>"
    And the file "second.<suffix>" has not been created
    When I submit the new <kind> box while updates are delayed
    Then the address is "/second.<suffix>"
    And the new <kind> box is gone
    And there should be no page errors

    Examples:
      | kind     | suffix |
      | outline  | olai   |
      | document | md     |

  Scenario: An arriving document body leaves the reopened filename box focused
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I open the new document box
    And I fill the new document box with "first.md"
    And I hold incoming updates to the original browser tab
    And I submit the new document box while updates are delayed
    And I press "Escape" without waiting
    Then the new document box is gone
    When I open the new document box
    And I fill the new document box with "second.md"
    And I release incoming updates to the original browser tab
    Then the new document box is ready
    And the arriving document editor leaves the new document box focused
    When I press "Enter" without waiting
    Then the address is "/second.md"
    And the new document box is gone
    And there should be no page errors

  Scenario Outline: Pending creation cannot submit or discard the next filename
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I open the new <kind> box
    And I fill the new <kind> box with "first.<suffix>"
    And I hold incoming updates to the original browser tab
    And I submit the new <kind> box while updates are delayed
    And I fill the new <kind> box with "second.<suffix>"
    And I submit the new <kind> box while updates are delayed
    And I release incoming updates to the original browser tab
    Then the address is "/first.<suffix>"
    And the new <kind> box still holds "second.<suffix>"
    And the file "second.<suffix>" has not been created
    When I submit the new <kind> box while updates are delayed
    Then the address is "/second.<suffix>"
    And the new <kind> box is gone
    And there should be no page errors

    Examples:
      | kind     | suffix |
      | outline  | olai   |
      | document | md     |

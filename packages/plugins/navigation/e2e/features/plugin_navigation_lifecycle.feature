Feature: Plugin changes preserve working navigation and editing
  The runtime rebuilds the browser's contributions when a row changes. Test
  the page and its data after that rebuild, not only the plugin switch's label.

  @scratch:journal
  Scenario: A journal route returns with its data after its plugin is remounted
    Given I open the day "2019-11-05"
    And I mark the page
    Then the day open is "2019-11-05"
    When I open the plugins panel
    And I switch the plugin "journal" off
    And I close the plugins panel
    Then the journal chrome is absent
    And no journal page is drawn
    When I open the plugins panel
    And I switch the plugin "journal" on
    And I close the plugins panel
    Then the day open is "2019-11-05"
    And the day "2019-11-05" has something on it
    When I click the day "2019-11-06"
    Then the day open is "2019-11-06"
    And the node "pack" is shown
    And the page has not reloaded
    And there should be no page errors

  # `now` is served here because the agenda is a PART of the Now page
  # now: a journal switched on with no Now row has nowhere to draw it.
  @scratch:agenda @rows:vault,olai,chat,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins,now
  Scenario: A journal enabled for the first time serves its agenda
    Given I open the app
    And I mark the page
    Then the journal chrome is absent
    When I open the plugins panel
    And I switch the plugin "journal" on
    And I close the plugins panel
    # IN PLACE, which is what this scenario is about: the agenda is reached
    # through the column's own **Now** row and unfolded where it is drawn, so
    # a journal that arrived mid-session serves it without the tab reloading.
    And I follow the agenda link
    And I unfold the agenda part
    Then the spine's "late" rows are "permit, visas, posts"
    And the node "permit" has status "doing"
    And the page has not reloaded
    And there should be no page errors

  @scratch:good
  Scenario: Editing and search work after a neighboring plugin leaves
    Given I open the outline "house.olai"
    And I mark the page
    When I filter the page by "hinges"
    And I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the filter box holds "hinges"
    And the node "hinges" is shown
    When I clear the filter
    And I click the title of "handles"
    And I select all and type "choose the bronze handles"
    And I press "Enter"
    Then "house.olai" holds a node titled "choose the bronze handles"
    When I press the palette shortcut
    And I type "bronze" into the palette
    Then the palette lists the node "choose the bronze handles"
    When I pick the palette item "choose the bronze handles"
    Then the unified destination row "handles" is selected
    And the page has not reloaded
    And there should be no page errors

  @scratch:good @git:repo
  Scenario: A remounted ledger records edits made while it was absent
    Given I open the outline "house.olai"
    And I mark the page
    When I open the plugins panel
    And I switch the plugin "git" off
    And I close the plugins panel
    Then the header has no git indicator
    When I click the title of "handles"
    And I select all and type "choose the bronze handles"
    And I press "Enter"
    Then "house.olai" holds a node titled "choose the bronze handles"
    And olai has recorded 0 commits here
    When I open the plugins panel
    And I switch the plugin "git" on
    And I close the plugins panel
    Then the header shows one git indicator
    And the commit pill says 2 uncommitted
    When I open the commit panel
    And I commit with the message "edits survived the ledger flip"
    Then the commit pill says "committed"
    And the last commit is "olai: edits survived the ledger flip" by "web"
    And the repository is clean
    And the page has not reloaded
    And there should be no page errors

  # THE PALETTE'S DRAWING GOES WHILE IT IS OPEN. Navigation draws the palette
  # and the shortcuts sheet, so switching it off takes the drawing down with a
  # modal up. What these hold is that this raises no page error and no Solid
  # finding, and that the page takes typing once navigation is back. They
  # cannot tell a modal that was closed from one that was only removed: both
  # take it off the page and end its inertness. The sheet's case fails on the
  # code before its fix (closing it fired `focusin` inside the teardown, whose
  # listener writes); the palette's passes there too, since its `close()`
  # hands nothing back. The lane that held the caret goes with navigation, so
  # there is nowhere for the keyboard to be handed back to.
  @scratch:good
  Scenario: Navigation switched off with the palette open puts the palette down
    Given the vault defines a non-UI host management controller
    And I open the outline "house.olai"
    And I open the plugins panel
    And I approve the plugin "management-controller"
    And I close the plugins panel
    When I type "kitchen" into the filter box
    And I press the palette shortcut
    Then the command palette is open
    When the non-UI controller sets plugin "navigation" off
    Then the command palette is closed
    When the non-UI controller sets plugin "navigation" on
    And I type "sink" into the filter box
    Then there should be no page errors

  @scratch:good
  Scenario: Navigation switched off with the shortcuts sheet open puts the sheet down
    Given the vault defines a non-UI host management controller
    And I open the outline "house.olai"
    And I open the plugins panel
    And I approve the plugin "management-controller"
    And I close the plugins panel
    When I type "kitchen" into the filter box
    And I press the palette shortcut
    And I pick the palette item "Keyboard shortcuts"
    Then the shortcuts are showing
    When the non-UI controller sets plugin "navigation" off
    Then the shortcuts are put away
    When the non-UI controller sets plugin "navigation" on
    And I type "sink" into the filter box
    Then there should be no page errors

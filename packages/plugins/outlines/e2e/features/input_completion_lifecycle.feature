@scratch:good
Feature: Input completion choices survive rebuilding the same draft
  Background:
    Given I open the outline "house.olai"
    And I mark the page

  Scenario: A dismissed date completion stays dismissed when the editor rebuilds
    When I click the title of "handles"
    And I type " !tom"
    Then the date completions are open
    When I press "Escape"
    Then no completions are open
    When I open another browser tab
    And I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    And I use the original browser tab
    Then chat controls are gone-from the outline
    And the row being typed holds "choose the handles !tom"
    And no completions are open
    When I type "orrow is prose"
    And I click away from the editor
    Then "house.olai" holds a node titled "choose the handles !tomorrow is prose"
    And the page has not reloaded
    And there should be no page errors

  Scenario: A mirror query stays usable when the editor rebuilds
    When I click the title of "knobs"
    And I type " ((compost"
    Then the mirror completions are open
    And the completions include "the compost heap"
    When I open another browser tab
    And I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    And I use the original browser tab
    Then chat controls are gone-from the outline
    And the mirror completions are open
    And the completions include "the compost heap"
    When I press "Enter"
    Then "house.olai" holds a mirror of "compost" under "install"
    And the row being typed holds "pick the knobs"
    When I press "Escape"
    And I press "ControlOrMeta+z"
    Then "house.olai" holds no mirror of "compost"
    And the page has not reloaded
    And there should be no page errors

  Scenario: Arrow movement after typing determines where text continues after a rebuild
    When I click the title of "handles"
    And I select all and type "abcde"
    And I press "ArrowLeft"
    And I press "ArrowLeft"
    # The second tab can cross the idle-save deadline. Establish the first
    # commit before the provider flip, then verify both retained undo entries.
    Then "house.olai" holds a node titled "abcde"
    And I open another browser tab
    And I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    And I use the original browser tab
    Then chat controls are gone-from the outline
    When I type "|"
    And I click away from the editor
    Then "house.olai" holds a node titled "abc|de"
    When I press "ControlOrMeta+z"
    Then "house.olai" holds a node titled "abcde"
    When I press "ControlOrMeta+z"
    Then "house.olai" holds a node titled "choose the handles"
    And the page has not reloaded
    And there should be no page errors

  Scenario: A new edit on the same row starts with completion offers enabled
    When I click the title of "handles"
    And I type " !tom"
    Then the date completions are open
    When I press "Escape"
    And I press "Escape"
    Then no row is being edited
    When I click the title of "handles"
    And I type " !tom"
    Then the date completions are open
    When I press "Enter"
    Then "house.olai" holds the node "handles" dated tomorrow
    And the row being typed holds "choose the handles"
    And the page has not reloaded
    And there should be no page errors

  # A LIST TAKES A KEY ONLY WHERE THE CARET IS. Clicking the end of
  # "kitchen remodel #home" arms the tag list; once the caret leaves the tag,
  # the list goes, and Enter is the row's own: at column 0, a blank above.
  Scenario: Home takes the caret out of a tag, and Enter opens a row above
    When I click the title of "kitchen"
    Then the tag completions are open
    When I press "Home"
    Then no completions are open
    When I press "Enter"
    Then a new row is being typed
    And the row being typed is drawn immediately above the title of "kitchen"
    And the node "kitchen" has the title "kitchen remodel #home"
    And there should be no page errors

  Scenario: A caret the page moves out of a tag withdraws the list, and Enter opens a row above
    When I click the title of "kitchen"
    Then the tag completions are open
    When I put the caret at the start of the line
    And I press "Enter"
    Then no completions are open
    And a new row is being typed
    And the row being typed is drawn immediately above the title of "kitchen"
    And the node "kitchen" has the title "kitchen remodel #home"
    And there should be no page errors

  Scenario: Arrowing back past the # withdraws the tag list
    # Five steps left of "#home" puts the caret before the "#".
    When I click the title of "kitchen"
    Then the tag completions are open
    When I press "ArrowLeft"
    And I press "ArrowLeft"
    And I press "ArrowLeft"
    And I press "ArrowLeft"
    And I press "ArrowLeft"
    Then no completions are open
    And there should be no page errors

  Scenario: A caret moved and Enter pressed in one task is judged where the caret is
    # Nothing has told the page the caret moved: only the field can answer.
    When I click the title of "kitchen"
    Then the tag completions are open
    When I put the caret at the start of the line and press "Enter" in the same task
    Then a new row is being typed
    And the row being typed is drawn immediately above the title of "kitchen"
    And the node "kitchen" has the title "kitchen remodel #home"
    And there should be no page errors

  Scenario: Home takes the caret out of a date phrase, and Enter opens a row above
    When I click the title of "handles"
    And I type " !tom"
    Then the date completions are open
    When I press "Home"
    Then no completions are open
    When I press "Enter"
    Then a new row is being typed
    And the row being typed is drawn immediately above the title of "handles"
    And there should be no page errors

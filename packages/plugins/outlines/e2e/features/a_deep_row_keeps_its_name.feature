@share-scratch
@scratch:good
Feature: A deep row keeps its name
  A row's line lays itself out by its OWN width, not the window's. Fifteen
  levels down, a wide window has a narrower line than a phone, and while it was
  asked the window it kept the wide layout: every piece on the line refused to
  shrink except the title, and the title alone paid for each level of indent,
  down to a few letters. Now a line is ROOMY when the window is a desk's AND the
  line itself is at least 28rem wide; anything else is TIGHT, which is the
  phone's arrangement — the title has the whole line, a date drops under a long
  title, and "Start an agent" is drawn on the row you are in rather than held
  invisibly on every row (a row's ••• menu still has it). A row's own page has
  no •••: there the offer beside its name is drawn only on a roomy line, and in
  a tight one the row's ••• on its outline is where an agent is started.

  The outline is invented: a narrowboat refit, one branch twenty levels deep,
  and a second section of two shallow rows. `@scratch:` because each scenario
  writes it; the corpus is restored between scenarios.

  Background:
    Given I open the outline "house.olai"
    When I write the boat refit into "house.olai"
    Then the node "licence" is shown

  Scenario: On a desk a deep row gets its whole line, and a shallow one is as it was
    When the window is 1024 by 900
    Then the sidebar is open on desktop
    # The deep row: its line is narrower than the threshold, so it is tight.
    And the line of "threads" is narrower than 28rem
    And the title of "threads" shows two lines and says it is folded
    And the title of "threads" spans its line
    And each of the two lines of the title of "threads" holds words
    And the date of "threads" sits under its title
    When I hover the node "threads"
    Then the agent offer on "threads" is not drawn
    When I click the title of "threads"
    Then the agent offer on "threads" is seen
    # A shallow row on the same page, laid out exactly as before.
    And the line of "licence" is at least 28rem wide
    And the title of "licence" is one line
    And the date of "licence" sits beside its title
    And the agent offer on "licence" waits unseen in its place
    When I hover the node "licence"
    Then the agent offer on "licence" is seen
    And there should be no page errors

  Scenario: In a narrow column beside another, even a top-level row is a tight line
    When the window is 1024 by 900
    And I open the address "/s/house.olai/house.olai"
    Then the node "mooring" is shown in pane 1
    And the line of "mooring" in pane 1 is narrower than 28rem
    When I hover the node "mooring" in pane 1
    Then the agent offer on "mooring" in pane 1 is not drawn
    When I click the title of "mooring" in pane 1
    Then the agent offer on "mooring" in pane 1 is seen
    And there should be no page errors

  Scenario: On a row's own page the offer beside its name waits for a roomy line
    When the window is 800 by 900
    And I open the node "mooring"
    Then the line of the page's name is narrower than 28rem
    When I hover the page's name
    Then the agent offer on the page's name is not drawn
    # ...and the door for a tight line is the row's ••• on its outline.
    When I open the outline "house.olai"
    And I open the node menu of "mooring"
    Then the node menu offers "Start an agent"
    When I press "Escape"
    And the window is 1440 by 900
    And I open the node "mooring"
    Then the line of the page's name is at least 28rem wide
    When I hover the page's name
    Then the agent offer on the page's name is seen
    And there should be no page errors

  # ── the floor, and the branch that scrolls ────────────────────────────
  #
  # Past a certain depth no layout helps: something must give, and it is the
  # pane. A row is never narrower than its floor (10rem: its controls and about
  # a dozen letters a line); deeper rows keep that width and run past the right
  # edge, and each top-level branch scrolls sideways on its own to reach them.
  # The page, the sidebar and every pinned heading stay where they are.
  Scenario: Past the floor a row keeps its width, and only its branch scrolls sideways
    When the window is 1024 by 900
    Then every row of "refit" past the floor is exactly the floor wide, one indent in from its parent
    And the branch of "refit" holds more than it shows
    And the page is no wider than the screen
    And the rows of the branch of "refit" have room for their rings
    When I note where the page's chrome stands
    And I scroll the branch of "refit" sideways to its end
    Then the page's chrome stands where it stood
    And the page is no wider than the screen
    And the branch of "mooring" is not scrolled
    And the branch of "refit" has nowhere to scroll up or down
    And the rows of the branch of "refit" have room for their rings
    # At the floor the offer may be wider than its row; it is still whole.
    When I click the title of "ask-shop"
    Then the agent offer on "ask-shop" can be brought whole into view
    And there should be no page errors

  @phone
  Scenario: On a phone, rows above the floor are laid out as before and the rest scroll
    Then every row of "refit" past the floor is exactly the floor wide, one indent in from its parent
    And the branch of "refit" holds more than it shows
    And the page is no wider than the screen
    When I note where the page's chrome stands
    And I scroll the branch of "refit" sideways to its end
    Then the page's chrome stands where it stood
    And the page is no wider than the screen
    And the branch of "mooring" is not scrolled
    And the branch of "refit" has nowhere to scroll up or down
    And there should be no page errors

  # On a row's own page the rows under it are its sections, and each of their
  # branches is the one that scrolls; the trail and the page's name stay put.
  Scenario: On a row's page, the deep rows under it keep the floor too
    When the window is 1024 by 900
    And I open the node "hull"
    Then the node "batch" is shown
    And every row of "bay" past the floor is exactly the floor wide, one indent in from its parent
    And the branch of "bay" holds more than it shows
    When I note where the page's chrome stands
    And I scroll the branch of "bay" sideways to its end
    Then the page's chrome stands where it stood
    And the page is no wider than the screen
    And there should be no page errors

  # What hangs under a row at the floor keeps working: its note is the row's
  # width rather than nothing, and the fold still measures.
  Scenario: At the floor a row's note and its fold still work
    When the window is 1024 by 900
    Then the note of "ask-shop" is as wide as its row
    And the title of "ask-shop" shows two lines and says it is folded
    And the title of "blue-lid" is one line
    And the node "blue-lid" shows no pilcrow
    And there should be no page errors

  # A panel that opens in place under a row at the floor is drawn at its own
  # width — as wide as under a row with room — and runs past the row; the
  # branch scrolls to all of it.
  Scenario Outline: At the floor the <panel> under a row is whole and can be reached
    When the window is 1024 by 900
    And I open the node menu of "licence"
    And I choose "<entry>" from the node menu
    And I note how wide the controls of the "<panel>" under "licence" are
    And I press "Escape"
    And I open the node menu of "ask-shop"
    And I choose "<entry>" from the node menu
    Then every control of the "<panel>" under "ask-shop" is as wide as noted, and can be reached
    And the page is no wider than the screen
    And there should be no page errors

    Examples:
      | entry                | panel           |
      | Change date…         | date picker     |
      | Set repeat…          | repeat picker   |
      | More › Add property… | property editor |
      | More › Link to…      | link panel      |

  # The move picker, on a row's page: opening it on the whole outline raises
  # Solid's WIDE_SCOPE_DEPS in the editor's walk of the page on master as on
  # this branch (`edit/editing.tsx`'s `present`), so it is opened where the
  # page draws a dozen rows — narrow enough that the deepest of them is at its
  # floor.
  Scenario: At the floor the move picker under a row is whole and can be reached
    When the window is 800 by 900
    And I open the node "clips"
    Then the node "batch" is shown
    And every row of "order-clips" past the floor is exactly the floor wide, one indent in from its parent
    When I open the node menu of "order-clips"
    And I choose "Move to…" from the node menu
    And I note how wide the controls of the "move picker" under "order-clips" are
    And I press "Escape"
    And I open the node menu of "batch"
    And I choose "Move to…" from the node menu
    Then every control of the "move picker" under "batch" is as wide as noted, and can be reached
    And the page is no wider than the screen
    And there should be no page errors

  # ── dragging, sweeping and arriving in a branch scrolled sideways ─────
  #
  # The drop line and the sweep's band promise what a gesture would do, and
  # they are drawn over the rows a person can see: inside the branch, where the
  # rows are drawn now. Arriving at a row by any route brings its start into
  # view sideways as well as up and down.
  Scenario: A row dropped into a branch scrolled sideways lands where the line said
    When the window is 1024 by 1400
    And I scroll the branch of "refit" sideways to its end
    And I pick up the bullet of "licence" and hold it one step in under the title of "batch"
    Then the drop line would put it under "batch"
    And the drop line would put it first
    And the drop line lies inside the branch of "refit"
    And the page is no wider than the screen
    When I let go
    Then the node "licence" is a child of "batch"
    And the page is no wider than the screen
    And there should be no page errors

  # The top level never scrolls: a row dropped there beside a branch scrolled
  # sideways is asked for where a top-level row starts, and its line is drawn
  # there, uncut by the branch.
  Scenario: A row dropped at the top level after a scrolled section lands there, its line where a top-level row starts
    When the window is 1024 by 1400
    And I scroll the branch of "refit" sideways to its end
    And I pick up the bullet of "licence" and hold it under the title of "batch" where "refit" starts
    Then the drop line would put it at the top level
    And the drop line would put it after "refit"
    And the drop line starts where the line of "refit" starts
    When I let go
    Then the node "licence" is a top-level row right after "refit"
    And there should be no page errors

  Scenario: Beside a branch at rest, the top level's line starts where a top-level row starts
    When the window is 1024 by 1400
    And I pick up the bullet of "licence" and hold it under the title of "batch" where "refit" starts
    Then the drop line would put it at the top level
    And the drop line starts where the line of "refit" starts
    When I press "Escape"
    Then no drop line is shown
    And the node "licence" is a child of "mooring"
    And there should be no page errors

  # A section's first child is drawn in its branch, so the line promising one
  # is drawn with the branch's rows, wherever the branch has put them.
  Scenario: A row dropped as a scrolled section's first child has its line with the rows
    When the window is 1024 by 1400
    And I scroll the branch of "refit" sideways a little
    And I pick up the bullet of "licence" and hold it one step in under the title of "refit"
    Then the drop line would put it under "refit"
    And the drop line would put it first
    And the drop line starts where the rows of the branch of "refit" are drawn
    And the drop line lies inside the branch of "refit"
    When I let go
    Then the node "licence" is a child of "refit"
    And there should be no page errors

  Scenario: Scrolling a branch under a held row moves the drop line with the rows
    When the window is 1024 by 1400
    And I scroll the branch of "refit" sideways to its end
    And I pick up the bullet of "licence" and hold it above the title of "blue-lid"
    Then the drop line would put it under "ask-shop"
    When I note where the drop line is
    And I scroll the branch of "refit" back a little while holding the row
    Then the drop line has moved with the rows
    And the drop line lies inside the branch of "refit"
    And the page is no wider than the screen
    When I let go
    Then the node "licence" is a child of "ask-shop"
    And there should be no page errors

  # On a row's page of nine rows, in a window narrow enough for its floor to
  # bind: picking a run raises Solid's WIDE_SCOPE_DEPS in the pick's walk of
  # the page (`select/selection.ts`) once a page holds a dozen rows this deep,
  # on master as on this branch.
  Scenario: A sweep across a branch scrolled sideways picks what it crossed, inside the branch
    When the window is 360 by 1600
    And I open the node "tin"
    Then the node "batch" is shown
    # Part of the way, so rows still run on past the right edge.
    When I scroll the branch of "sort" sideways a little
    And I sweep from beside "cloth" down to "blue-lid"
    Then the band is crossing 4 rows
    And the band reaches no further right than the branch of "sort" shows
    And the page is no wider than the screen
    When I let go
    # One row to a verb: the four are a chain, and a subtree moves whole.
    Then 1 rows are picked
    And the row "cloth" is picked
    And the row "ask-shop" is picked
    And the row "blue-lid" is picked
    And there should be no page errors

  # The list that scrolls is not a press a sweep begins on: its scrollbar is
  # drawn inside it, and an overlay bar takes no room a press could be told
  # apart by. The strip beside its first-level rows still is one. (The suite's
  # browser draws no bars; a press on the list's own box is the same press.)
  Scenario: A press on a branch's own box keeps the pick, and the strip beside its rows still sweeps
    When the window is 360 by 1600
    And I open the node "tin"
    Then the node "batch" is shown
    When I sweep from beside "label" down to "brass"
    Then the band is crossing 2 rows
    When I let go
    Then the row "label" is picked
    # Taller, so the bar a pick raises at the foot of the window is clear of
    # the branch's own foot.
    When the window is 360 by 2200
    And I press the branch of "sort" under its last row and pull
    Then no band is drawn
    And the row "label" is picked
    When I let go
    Then the row "label" is picked
    And there should be no page errors

  # The branch's top room lies over the foot of whatever its section draws
  # above it; a press there is still that thing's.
  Scenario: A press in a branch's top room reaches what its section draws above it
    When the window is 1024 by 900
    Then a press in the top room of the branch of "refit" reaches what is drawn there
    When I write the boat refit with a note on each section into "house.olai"
    Then the note of "mooring" is shown
    And a press in the top room of the branch of "refit" reaches what is drawn there
    And a press in the top room of the branch of "mooring" reaches what is drawn there
    When I open the node menu of "mooring"
    And I choose "Set date…" from the node menu
    Then a press in the top room of the branch of "mooring" reaches what is drawn there
    And there should be no page errors

  Scenario: Clicking the part of a cut row that shows brings its start into view
    When the window is 1024 by 1400
    And I scroll the branch of "refit" sideways to its end
    Then the start of "hull" is out of view
    When I click the part of the line of "hull" that shows
    Then the title of "hull" is being typed
    And the start of "hull" is in view
    # A first-level row arrives where it stands at rest.
    And the branch of "refit" is back at rest
    And the ring of "hull" is whole on its left inside its branch
    And there should be no page errors

  Scenario: ↓ onto a cut row brings its start into view
    When the window is 1024 by 1400
    And I scroll the branch of "refit" sideways to its end
    And I click the title of "refit"
    And I press "ArrowDown"
    Then the title of "hull" is being typed
    And the start of "hull" is in view
    And the branch of "refit" is back at rest
    And the ring of "hull" is whole on its left inside its branch
    And there should be no page errors

  # On a phone a row thirteen levels down starts past the right edge of its
  # branch at rest. (A landing on the deepest rows of this outline raises
  # Solid's WIDE_SCOPE_DEPS in the landing's walk to the row, on master as on
  # this branch; thirteen levels does not.)
  @phone
  Scenario: A link or a search that lands on a deep row brings it into view sideways
    Then the start of "label" is out of view
    When I open the address "/house.olai#label"
    Then the node "label" is focused
    And the start of "label" is in view
    And the ring of "label" is whole on its left inside its branch
    When I open the outline "house.olai"
    Then the start of "label" is out of view
    When I press the palette shortcut
    And I type "Label each bag" into the palette
    And I pick the palette item "Label each bag"
    Then the start of "label" is in view
    And the ring of "label" is whole on its left inside its branch
    And there should be no page errors

  Scenario: A search that lands on a shallow row brings a branch scrolled sideways back
    When the window is 1024 by 900
    And I scroll the branch of "refit" sideways to its end
    Then the start of "hull" is out of view
    When I press the palette shortcut
    And I type "Hull and engine" into the palette
    And I pick the palette item "Hull and engine"
    Then the node "hull" is focused
    And the start of "hull" is in view
    And the branch of "refit" is back at rest
    And the ring of "hull" is whole on its left inside its branch
    And there should be no page errors

  # A FINGER, which is how a phone scrolls a branch: dragged sideways over the
  # rows it scrolls the branch and not the page, and past the branch's end the
  # page stays put. A finger held on a row in the branch is still the long
  # press that opens its menu.
  @phone
  Scenario: A finger drags a branch sideways, and a finger held on a row in it opens its menu
    When I drag a finger sideways across the rows of "refit" by 150 pixels
    Then the branch of "refit" has scrolled sideways and the page has not
    When I drag a finger sideways across the rows of "refit" by 900 pixels
    Then the branch of "refit" is at its far end
    And the branch of "refit" has scrolled sideways and the page has not
    And the page is no wider than the screen
    When I hold a finger on the part of the line of "ask-shop" that shows
    Then the node menu is open
    And no row is being edited
    And there should be no page errors

  Scenario: The ••• menu and the completions of a deep row hang from it while its branch scrolls
    When the window is 1024 by 1400
    And I scroll the branch of "refit" sideways to its end
    And I open the node menu of "ask-shop"
    Then the node menu hangs from the row "ask-shop"
    When I scroll the branch of "refit" back a little
    Then the node menu hangs from the row "ask-shop"
    When I press "Escape"
    And I click the title of "ask-shop"
    And I type " [[fin"
    Then the wikilink completions are open
    And the completions hang from the title of "ask-shop"
    When I scroll the branch of "refit" back a little
    Then the completions hang from the title of "ask-shop"
    And there should be no page errors

  # A phone's window is tight at every width, as it always was: the same facts
  # `title_markdown.feature` and `on_a_phone.feature` hold a phone's rows to.
  @phone
  Scenario: On a phone the deep outline is laid out as a phone's always was
    Then the title of "cooling" shows two lines and says it is folded
    And the title of "cooling" takes most of the width of its row
    And the bullet of "cooling" sits beside the first line of its title
    And the pilcrow of "cooling" sits on the first line of its title
    And the date of "measure" sits under its title
    And the agent offer on "measure" is not drawn
    When I tap the title of "measure"
    Then the agent offer on "measure" is drawn
    And the agent offer on "licence" is not drawn
    And there should be no page errors

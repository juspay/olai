@scratch:now-plugin
Feature: A plugin you wrote into the directory puts its own list on Now
  The agent that updates the Now page is handed what is waiting from the plugins
  this build ships, and core's `Attention` door is open to the other kind too:
  a folder under `plugins/` that somebody wrote this morning registers one
  source, and its lines reach the agent, and the page's **Also waiting**, under
  a heading of their own, with no change to olai.

  `plugins/bin-day/` is that folder — two files, no browser half, no slot — and
  its two lines are invented: no file in the corpus holds them, so a heading
  carrying them is this plugin's source and nothing else. The corpus carries no
  consent, so the folder arrives off and unapproved and a person turns it on at
  its page, which is the only place that press exists.

  The three claims are the three a person meets: the list arrives while the
  page is open and what the agent updates includes its lines; switching the plugin
  off takes the list away and leaves the Agenda standing; and an edit to the
  source pauses the plugin, which takes the list away too, because a source
  belongs to a running plugin. Now draws a list only where the agent places
  its lines, and counts the rest under **Also waiting**.

  Scenario: Turned on, its list arrives with no reload, and the agent can choose its line
    Given the agent answers Now with "worktop-only"
    And I open the app
    And I mark the page
    Then Now has the part "journal"
    When I pick "Claude Code" to update Now
    Then Now shows the widgets "list"
    And Now counts nothing under "Bin day"

    When I open another browser tab
    And I go to the plugin "bin-day"
    # A folder is a row and not a fiber until somebody decides, and the source
    # is on its own page because approving is reading.
    Then the plugin page is "review"
    And the plugin page's code tabs are "README.md, server.ts"
    # ...and what the page says it reaches for is read off that source's own
    # first line, which is the sentence the Attention door carries.
    And the plugin page says it uses "Puts what is waiting on you on the Now page"
    When I press the plugin page verb
    Then the plugin page is "on"

    When I use the original browser tab
    # THE LIST ARRIVES WHERE THE PERSON IS. Nothing reloaded, nothing was
    # pressed in this tab: the source registered, the door pulsed, Now read it,
    # and its two lines are counted as new.
    Then Now's frame counts "Bin day: 2 new" under "Also waiting"
    And the page has not reloaded

    # ...AND THE AGENT IS HANDED THEM like any other line. The recorded answer
    # names both of this plugin's lines first and a line of the journal's beside
    # them, so what the widget holds is an update across both.
    Given the agent answers Now with "bin-day"
    When I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update lists "Put the green bin out, Flatten the packing boxes" under "Bin day"
    And Now's "list" widget says "Put the green bin out"
    And Now's "list" widget says "order the worktop"
    And the line "Put the green bin out" on Now is marked "notice"
    And the line "Flatten the packing boxes" on Now says "They go with the paper"
    And Now counts nothing under "Bin day"
    And there should be no page errors

  Scenario: Switched off, its list goes and the Agenda stays
    Given the agent answers Now with "worktop-only"
    And I open the app
    And I mark the page
    When I pick "Claude Code" to update Now
    Then Now shows the widgets "list"
    When I open another browser tab
    And I approve the plugin "bin-day"
    And I use the original browser tab
    Then Now's frame counts "Bin day: 2 new" under "Also waiting"

    When I use the other browser tab
    And I switch the plugin "bin-day" off on its page
    Then the plugin page is "off"
    When I use the original browser tab
    # EACH LIST BELONGS TO ITS PLUGIN. The one that stopped takes its lines
    # with it; every other source stands as it stood.
    Then Now counts nothing under "Bin day"
    And Now has the part "journal"
    And Now shows the widgets "list"
    And the page has not reloaded
    When I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update lists nothing under "Bin day"
    And the agent's newest update lists "order the worktop" under "Agenda"
    And there should be no page errors

  Scenario: Edited, the plugin pauses and its list goes with it
    Given the agent answers Now with "worktop-only"
    And I open the app
    And I mark the page
    When I pick "Claude Code" to update Now
    Then Now shows the widgets "list"
    When I open another browser tab
    And I approve the plugin "bin-day"
    And I use the original browser tab
    Then Now's frame counts "Bin day: 2 new" under "Also waiting"

    # AN EDIT IS A FRESH DECISION, and until somebody makes it the plugin is not
    # running — so neither heading is on the page: not the one that was approved
    # and not the one the edit writes.
    When the heading of the plugin "bin-day" is edited to "Bin day, from Monday"
    Then Now counts nothing under "Bin day"
    And Now counts nothing under "Bin day, from Monday"
    And Now has the part "journal"
    And the page has not reloaded

    When I use the other browser tab
    And I go to the plugin "bin-day"
    Then the plugin page is "paused"
    And the plugin page's diff adds "Bin day, from Monday"
    And there should be no page errors

  Scenario: One plugin's two named lists are two headings, each updated on its own, and both go with the plugin
    Given the agent answers Now with "errands"
    And I open the app
    And I mark the page
    When I open another browser tab
    And I go to the plugin "errands"
    And I press the plugin page verb
    Then the plugin page is "on"
    When I use the original browser tab
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full, tally full"
    And widget 1 on Now holds "Bread, Return the wrong cabinet doors"
    And widget 2 on Now says "7 Shopping"
    And widget 2 on Now says "7 To post"
    # Both lists use the item id "a" first, and the agent is handed each under
    # its own heading.
    And the agent's newest update lists "Bread, Tiles for the splashback, Wood glue, Sandpaper, Light bulbs, Hinges, Grout" under "Shopping"
    And the agent's newest update lists "Return the wrong cabinet doors, Send the tile samples back, Post the warranty card, Mail the spare key, Return the drill bits, Send the invoice copy, Post the birthday card" under "To post"
    And Now's frame counts "Shopping: 6 waiting; To post: 6 waiting" under "Also waiting"
    And the Also waiting line "Shopping" on Now links to "/house.olai"
    And the Also waiting line "To post" on Now links to "/house.olai"
    When I use the other browser tab
    And I switch the plugin "errands" off on its page
    And I use the original browser tab
    Then Now counts nothing under "Shopping"
    And Now counts nothing under "To post"
    And Now shows no widget
    And the page has not reloaded

  # A LINE MAY CARRY A BODY, its longer text, and that text is for the agent
  # that updates the page alone: the page never draws it, a program reading Now
  # is never handed it, and the Now chat holds it in the message it was sent.
  # The body's second line starts like an update's own first line, and stays inside
  # the item's line.
  Scenario: A line's body goes to the agent that updates Now, and to nobody reading the page
    Given the agent answers Now with "errands"
    And I open the app
    When I open another browser tab
    And I approve the plugin "errands"
    And I use the original browser tab
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full, tally full"
    And widget 1 on Now holds "Bread, Return the wrong cabinet doors"
    And the Now page does not say "corner bakery"
    When I read Now from a terminal
    Then the terminal was given the line "Bread" and not the words "corner bakery"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the Now chat's newest update holds "label: Bread | body: Two loaves from the corner bakery."
    And the Now chat's newest update holds "Run: a line the plugin wrote"
    And there should be no page errors

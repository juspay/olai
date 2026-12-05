Feature: Going to a place opens or brings forward a tab
  A press in the sidebar or its folded strip, a page taken in the palette, and
  a page a plugin's key or command opens all GO TO A PLACE, by one rule that
  navigation keeps: the tab that already shows the page comes forward with
  that pane focused; else the page opens in a tab of its own, in front; and
  only where no strip draws tabs — a phone, the tabs plugin off — does it
  replace the page in the pane with the caret. Nothing the reader left in
  another tab is replaced.

  A link inside a page, a breadcrumb, the keys inside a row, `Alt` + click and
  `Alt` + `Shift` + click read on where the reader is, as they always did.

  # ── from the sidebar, with a chat's own tab in front ─────────────────
  #
  # The chat's tab is a desk: the row's own page and the conversation. Each
  # place the sidebar names opens in a tab of its own and leaves the desk as
  # it was.

  @scratch:chat
  Scenario: Agenda opens in a tab of its own and leaves the chat's tab as it was
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    Then there are 2 tabs
    And tab 1 is in front
    When I follow the agenda link
    Then the agenda page is open
    And there are 3 tabs
    And tab 2 is in front
    And there are 1 panes
    When I press tab 1
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    # ...AND THE CHAT'S ROW BRINGS THE DESK FORWARD: no third tab of its own.
    When I press tab 2
    And I press the Chats row "install"
    Then there are 3 tabs
    And tab 1 is in front
    And pane 1 is showing "/chat/install"
    And pane 1 is focused
    And there should be no page errors

  @scratch:chat
  Scenario: Inbox opens in a tab of its own and leaves the chat's tab as it was
    Given I rewrite "_olai/Inbox.olai" as:
      """
      {"id":"captured","ord":"a0","title":"a line captured earlier"}
      """
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I open the Inbox from the sidebar
    Then there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: Today opens in a tab of its own and leaves the chat's tab as it was
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I follow the Today row
    Then the day open is today
    And there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: A file opens in a tab of its own and leaves the chat's tab as it was
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I click the outline "yard.olai"
    Then there are 3 tabs
    And tab 2 is in front
    And pane 0 is showing "/yard.olai"
    When I press tab 1
    Then pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: Trash opens in a tab of its own and leaves the chat's tab as it was
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I open the Trash
    Then there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: Settings opens in a tab of its own and leaves the chat's tab as it was
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I open "_olai/Settings.olai" from the vault group
    Then there are 3 tabs
    And tab 2 is in front
    And pane 0 is showing "/_olai/Settings.olai"
    When I press tab 1
    Then pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: A plugin's page opens in a tab of its own and leaves the chat's tab as it was
    Given the vault defines a non-UI host management controller
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I go to the plugin "management-controller"
    Then there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And there should be no page errors

  # ── the tab that shows it ────────────────────────────────────────────

  @corpus:good
  Scenario: A second press on a place brings its tab forward and opens no other
    Given I open the outline "house.olai"
    When I follow the agenda link
    Then there are 2 tabs
    And tab 1 is in front
    When I press tab 0
    And I follow the agenda link
    Then the agenda page is open
    And there are 2 tabs
    And tab 1 is in front
    And there should be no page errors

  @corpus:good
  Scenario: A press on the page already in front opens nothing and focuses its pane
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    Then there are 2 panes
    And pane 1 is focused
    When I click the outline "house.olai"
    Then there is 1 tab
    And there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/garden.olai"
    And pane 0 is focused
    And there should be no page errors

  @corpus:good
  Scenario: A page shown beside something else in another tab brings that tab forward with its pane focused
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    And I focus pane 0
    And I click the document "finishes.md"
    Then there are 2 tabs
    And tab 1 is in front
    When I click the outline "garden.olai"
    Then there are 2 tabs
    And tab 0 is in front
    And there are 2 panes
    And pane 1 is showing "/garden.olai"
    And pane 1 is focused
    And there should be no page errors

  @corpus:good
  Scenario: With three panes in front a press in the sidebar leaves all three as they were
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    And I alt-shift-click the document "finishes.md"
    Then there are 3 panes
    When I click the document "kitchen-sink.md"
    Then there are 2 tabs
    And tab 1 is in front
    And there are 1 panes
    When I press tab 0
    Then there are 3 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/garden.olai"
    And pane 2 is showing "/finishes.md"
    And there should be no page errors

  # ── what the tab left behind keeps ───────────────────────────────────

  @scratch:chat
  Scenario: The tab left behind keeps its unsent words, its open fold and its scroll place
    Given an outline and a taller document for scroll history
    And the window is shorter than the page
    And I open the outline "scroll-history.olai"
    And I open the "claude" agent on node "scroll-row-0"
    And the node agent's fold is ready
    And I type "words not sent yet" into the chat
    And I scroll to the bottom of the page
    # AWAY BY THE SIDEBAR...
    When I click the outline "yard.olai"
    Then there are 2 tabs
    And tab 1 is in front
    # ...AND BACK BY ITS TAB.
    When I press tab 0
    Then the page is back where I left it
    And the fold on "scroll-row-0" holds its transcript and composer
    And the chat input reads "words not sent yet"
    And there should be no page errors

  # ── Back, the folded strip, pins, a new file, the modifiers ──────────

  # The tab in front has a page of its own behind it in the window's history
  # (the zoom), so Back from the new tab has somewhere it could wrongly go.
  @corpus:good
  Scenario: Back in a tab the rule opened stays on that tab
    Given I open the outline "house.olai"
    And I zoom into the node "kitchen" in pane 0
    When I click the outline "garden.olai"
    Then there are 2 tabs
    And tab 1 is in front
    When I go back
    Then the address is "/garden.olai"
    And there are 2 tabs
    And tab 1 is in front
    And there should be no page errors

  @corpus:good
  Scenario: The folded sidebar's icons go to a place as the open sidebar's entries do
    Given I open the outline "house.olai"
    When I collapse the sidebar
    Then the sidebar rail is showing
    When I open the Trash from the rail
    Then there are 2 tabs
    And tab 1 is in front
    And pane 0 is showing "/trash"
    When I open the Agenda from the rail
    Then the agenda page is open
    And there are 3 tabs
    And tab 2 is in front
    And pane 0 is showing "/agenda"
    When I press tab 0
    And I open the Trash from the rail
    Then there are 3 tabs
    And tab 1 is in front
    And pane 0 is showing "/trash"
    And there should be no page errors

  @scratch:good
  Scenario: A pin to one page and a pin to a layout each open their tab once
    Given the directory has the pins:
      | /garden.olai                |
      | /s/house.olai/finishes.md   |
    And I open the outline "house.olai"
    When I follow the pin "/garden.olai"
    Then there are 2 tabs
    And tab 1 is in front
    And the address is "/garden.olai"
    When I press tab 0
    And I follow the pin "/garden.olai"
    Then there are 2 tabs
    And tab 1 is in front
    # A LAYOUT, found by its whole address (decision 8).
    When I follow the pin "/s/house.olai/finishes.md"
    Then there are 3 tabs
    And tab 2 is in front
    And there are 2 panes
    When I press tab 0
    And I follow the pin "/s/house.olai/finishes.md"
    Then there are 3 tabs
    And tab 2 is in front
    And there should be no page errors

  @scratch:good
  Scenario: A new file made with the + opens in a tab of its own
    Given I open the outline "house.olai"
    When I open the new outline box
    And I fill the new outline box with "made-here.olai"
    And I press "Enter"
    Then the new outline box is gone
    And there are 2 tabs
    And tab 1 is in front
    And the address is "/made-here.olai"
    And tab 0 holds "/house.olai"
    And there should be no page errors

  @corpus:good
  Scenario: Alt + click and Alt + Shift + click in the sidebar add a pane to the tab in front
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    Then there is 1 tab
    And there are 2 panes
    And pane 1 is showing "/garden.olai"
    When I alt-shift-click the document "finishes.md"
    Then there is 1 tab
    And there are 3 panes
    And there should be no page errors

  # ── from the palette and the keys ────────────────────────────────────

  @corpus:good
  Scenario: A file found in the palette and taken with Enter opens in a tab of its own
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "garden" into the palette
    And I point the palette at outline "garden.olai"
    And I press "Enter"
    Then there are 2 tabs
    And tab 1 is in front
    And the address is "/garden.olai"
    And tab 0 holds "/house.olai"
    And there should be no page errors

  @corpus:good
  Scenario: A file found in the palette and taken with the pointer opens in a tab of its own
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "garden" into the palette
    And I press the palette row "hit-garden.olai"
    Then there are 2 tabs
    And tab 1 is in front
    And the address is "/garden.olai"
    And there should be no page errors

  @corpus:good
  Scenario: A row found in the palette opens its page in a tab of its own
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "hinges" into the palette
    And I press the palette row "hit-#hinges"
    Then there are 2 tabs
    And tab 1 is in front
    And tab 0 holds "/house.olai"
    And there should be no page errors

  @corpus:good
  Scenario: Go to Agenda and Go to today each open a tab once
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "Go to Agenda" into the palette
    And I press "Enter" in the palette
    Then the agenda page is open
    And there are 2 tabs
    And tab 1 is in front
    When I press the palette shortcut
    And I type "Go to today" into the palette
    And I press "Enter" in the palette
    Then the day open is today
    And there are 3 tabs
    And tab 2 is in front
    When I press the palette shortcut
    And I type "Go to Agenda" into the palette
    And I press "Enter" in the palette
    Then there are 3 tabs
    And tab 1 is in front
    And there should be no page errors

  @corpus:good
  Scenario: A page a tab already shows, taken in the palette, brings that tab forward
    Given I open the outline "house.olai"
    When I click the outline "garden.olai"
    And I press tab 0
    And I press the palette shortcut
    And I type "garden" into the palette
    And I point the palette at outline "garden.olai"
    And I press "Enter"
    Then there are 2 tabs
    And tab 1 is in front
    And there should be no page errors

  @scratch:reader
  Scenario: A plugin's key and a plugin's command that open a page each open one tab
    Given I open the outline "book.olai"
    When I approve the plugin "reader"
    Then the sidebar draws the reading section
    And there are 2 tabs
    And tab 0 is in front
    When I press "ControlOrMeta+Shift+y"
    Then the open file is "vocabulary.olai"
    And there are 3 tabs
    And tab 1 is in front
    When I press tab 0
    And I press "ControlOrMeta+Shift+y"
    Then there are 3 tabs
    And tab 1 is in front
    And the open file is "vocabulary.olai"
    When I press tab 0
    And I press the palette shortcut
    And I type "Start review" into the palette
    And I press "Enter" in the palette
    Then the reader's own page is drawn at "review"
    And there are 4 tabs
    And tab 1 is in front
    When I press tab 0
    And I press the palette shortcut
    And I type "Start review" into the palette
    And I press "Enter" in the palette
    Then there are 4 tabs
    And tab 1 is in front
    And the reader's own page is drawn at "review"
    And there should be no page errors

  # A chat's tab is made in this fixture by a chat on a sentence of the book.
  @scratch:reader
  Scenario: With a chat's own tab in front, a plugin's key and command leave the chat's tab as it was
    Given I open the outline "book.olai"
    When I approve the plugin "reader"
    Then the sidebar draws the reading section
    When I open the "claude" agent on node "s1"
    And the node agent's fold is ready
    And I press the Chats row "s1"
    Then pane 1 is showing "/chat/s1"
    When I press "ControlOrMeta+Shift+y"
    Then the open file is "vocabulary.olai"
    When I press the Chats row "s1"
    Then pane 0 is showing "/zoom/#s1"
    And pane 1 is showing "/chat/s1"
    When I press the palette shortcut
    And I type "Start review" into the palette
    And I press "Enter" in the palette
    Then the reader's own page is drawn at "review"
    When I press the Chats row "s1"
    Then pane 0 is showing "/zoom/#s1"
    And pane 1 is showing "/chat/s1"
    And there should be no page errors

  # The palette's New plugin lands on the plugin's page, a page taken in the
  # palette like any other.
  @scratch:plugins
  Scenario: With a chat's own tab in front, the palette's New plugin opens the plugin's page in a tab of its own
    Given I open the outline "colours.olai"
    And I open the "claude" agent on node "amber"
    And the node agent's fold is ready
    And I press the Chats row "amber"
    Then there are 2 tabs
    When I press the palette shortcut
    And I open New plugin from the palette
    And I type "draws a tiny bar beside any number" into the palette box
    And I press "Enter" in the palette
    And I name the plugin "Bar beside"
    And I accept the name
    Then the address is "/plugins/bar-beside"
    And there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then pane 0 is showing "/zoom/#amber"
    And pane 1 is showing "/chat/amber"
    And there should be no page errors

  @scratch:chat
  Scenario: With a chat's own tab in front, the palette leaves the chat's tab as it was
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I press the palette shortcut
    And I type "yard" into the palette
    And I point the palette at outline "yard.olai"
    And I press "Enter"
    Then there are 3 tabs
    And tab 2 is in front
    And the address is "/yard.olai"
    When I press tab 1
    Then pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/chat/install"
    And there should be no page errors

  # The step row is the `test-palette` fixture's level, the same door every
  # plugin's levels use.
  @scratch:good @rows-on:test-palette
  Scenario: A palette row that is not a place does what it did and opens no tab
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "Keyboard shortcuts" into the palette
    And I press "Enter" in the palette
    Then the shortcuts are showing
    And there is 1 tab
    When I press "Escape"
    Then the shortcuts are put away
    When I press the palette shortcut
    And I type "test lev" into the palette
    And I press "Enter" in the palette
    Then the palette path is "test-levels"
    And there is 1 tab
    And there should be no page errors

  @corpus:good
  Scenario: Zoom in and zoom out by key stay in their pane and open no tab
    Given I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Alt+,"
    Then the address is "/zoom/#install"
    And there is 1 tab
    When I click the title of "handles"
    And I press "Alt+."
    Then the address is "/zoom/#handles"
    And there is 1 tab
    And there should be no page errors

  # ── a notification's press ───────────────────────────────────────────
  #
  # A press on a notification is going to a place, like a press in the
  # sidebar. It is pressed outside any pane, so it replaces no page: each of
  # these has a chat's own tab in front when it is pressed.

  @scratch:journal @alerts
  Scenario: A due reminder pressed with a chat's own tab in front opens Agenda in a tab of its own, and pressed again brings that tab forward
    Given every date is taken off "work.olai"
    And I open the app
    And I open the outline "work.olai"
    And I open the "claude" agent on node "deck"
    And the node agent's fold is ready
    And I press the Chats row "deck"
    Then there are 2 tabs
    And the notification worker is ready
    And I click the page
    When a task is due today
    Then a notification says "1 due today"
    When the notification is pressed
    Then the agenda says it is today
    And the address is "/agenda"
    And there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then pane 0 is showing "/zoom/#deck"
    And pane 1 is showing "/chat/deck"
    When the notification is pressed
    Then there are 3 tabs
    And tab 2 is in front
    And the address is "/agenda"
    And there should be no page errors

  # The chat that needs you is a chat pressed: it comes forward in its tab, or
  # opens as the pair in one of its own.
  @scratch:chat @alerts
  Scenario: Chat's "needs you" pressed with another page in front brings the chat forward, and that page keeps its tab
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And the notification worker is ready
    When I ask the agent "ask later"
    And I close the agent fold
    And I click the outline "yard.olai"
    Then there are 2 tabs
    When the agent is released
    Then a notification says "Waiting on your answer"
    When the notification is pressed
    Then there are 3 tabs
    And tab 2 is in front
    And pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    And the panel is open at the question
    # ITS TAB ALREADY IN FRONT: nothing opens.
    When the notification is pressed
    Then there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then the address is "/yard.olai"
    And there should be no page errors

  # The plugin's page is read once while it is built, which is this
  # scenario's wait for the files to reach the serve, and its tab is closed
  # again so the alert's press has no tab to find.
  @scratch:plugins @alerts
  Scenario: A plugin's alert pressed with a chat's own tab in front opens the plugin's page in a tab of its own, and pressed again the same tab
    Given I open the outline "colours.olai"
    And the notification worker is ready
    And I open the "claude" agent on node "amber"
    And the node agent's fold is ready
    And I press the Chats row "amber"
    Then there are 2 tabs
    When a conversation about the plugin "timer" called "Timer"
    And I rewrite "plugins/timer/README.md" as:
      """
      ---
      chat-agent-session: claude
      ---
      # Timer

      Counts the minutes while you are not looking.
      """
    Then the Plugins row "timer" is "building"
    When I rewrite "plugins/timer/server.ts" as:
      """
      import { definePlugin } from "@olai/plugin-api"
      import { Effect } from "effect"

      export default definePlugin({ name: "timer", needs: [], apply: Effect.void })
      """
    And I go to the plugin "timer"
    Then the plugin "timer" has written "server.ts"
    And there are 3 tabs
    When I close tab 2 with its button
    Then there are 2 tabs
    And tab 1 is in front
    When the terminal agent runs the plugin "timer"
    Then the Plugins row "timer" is "review"
    And the notification is titled "Timer is ready for you"
    When the notification is pressed
    Then the plugin page is about "timer"
    And there are 3 tabs
    And tab 2 is in front
    When I press tab 1
    Then pane 0 is showing "/zoom/#amber"
    And pane 1 is showing "/chat/amber"
    When the notification is pressed
    Then the plugin page is about "timer"
    And there are 3 tabs
    And tab 2 is in front
    And there should be no page errors

  # ONE DOOR for "take me to the chat that needs me", by the human's decision:
  # the key and the notification's press both open the next chat waiting in
  # the Chats list's order after the one in front, which may be another chat
  # than the one the banner names. On `master` the press opened the newest.
  @scratch:chat @alerts
  Scenario: Cmd/Ctrl + J and the "needs you" notification are one door
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And the notification worker is ready
    # EACH SPEAKS BEFORE IT ASKS, as a chat does.
    When I ask the agent "hello"
    Then the agent is idle
    When I ask the agent "ask later"
    And I close the agent fold
    And I click the outline "yard.olai"
    And the agent is released
    Then a notification says "Waiting on your answer"
    # ONE WAITING: both bring the same tab forward, and neither opens a second.
    When I press "ControlOrMeta+j"
    Then there are 3 tabs
    And tab 2 is in front
    And pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    When I press tab 1
    And the notification is pressed
    Then there are 3 tabs
    And tab 2 is in front
    And pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    # TWO WAITING, `order` asking after `kitchen`. From the same page in
    # front, the key and the press open the same chat: `kitchen`, first in
    # the list. `order` asks at once (`askstrict`), so no second release.
    When I press tab 0
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "hello"
    Then the agent is idle
    When I ask the agent "askstrict"
    Then the chat shows a question
    When I close the agent fold
    Then the agent "order" stands "needs-you"
    When I press tab 1
    And I press "ControlOrMeta+j"
    Then there are 3 tabs
    And tab 2 is in front
    And pane 1 is showing "/chat/kitchen"
    When I press tab 1
    And the notification is pressed
    Then there are 3 tabs
    And tab 2 is in front
    And pane 1 is showing "/chat/kitchen"
    # PRESSED AGAIN FROM THERE, each goes on to the other waiting chat.
    When I press "ControlOrMeta+j"
    Then there are 4 tabs
    And tab 3 is in front
    And pane 0 is showing "/zoom/#order"
    And pane 1 is showing "/chat/order"
    When I press tab 2
    And the notification is pressed
    Then there are 4 tabs
    And tab 3 is in front
    And pane 1 is showing "/chat/order"
    And there should be no page errors

  # ── everywhere ───────────────────────────────────────────────────────

  @corpus:good
  Scenario: After a reload, a place a remembered tab holds brings that tab forward
    Given I open the outline "house.olai"
    When I click the outline "garden.olai"
    And I press tab 0
    And I reload the page
    Then there are 2 tabs
    And tab 0 is in front
    # NOT DRAWN YET: a remembered tab is an address until it is shown.
    And there are 0 tabs drawn out of sight
    When I click the outline "garden.olai"
    Then there are 2 tabs
    And tab 1 is in front
    And the address is "/garden.olai"
    And there should be no page errors

  @corpus:good @phone
  Scenario: On a phone a press in the sidebar goes in place
    Given I open the outline "house.olai"
    When I tap the burger
    And I tap the outline "garden.olai"
    Then the address is "/garden.olai"
    And there are 1 panes
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @corpus:good @phone
  Scenario: On a phone a page taken in the palette goes in place
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "garden" into the palette
    And I point the palette at outline "garden.olai"
    And I press "Enter"
    Then the address is "/garden.olai"
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @scratch:reader @phone
  Scenario: On a phone a plugin's key goes in place
    Given I open the outline "book.olai"
    When I approve the plugin "reader"
    And I tap the burger
    Then the sidebar draws the reading section
    When I press "Escape"
    Then the drawer is closed
    When I press "ControlOrMeta+Shift+y"
    Then the open file is "vocabulary.olai"
    When I go back
    Then the address is "/book.olai"
    And there should be no page errors

  @scratch:journal @alerts @phone
  Scenario: On a phone a due reminder pressed goes in place, and Back returns
    Given every date is taken off "work.olai"
    And I open the app
    And I open the outline "work.olai"
    And the notification worker is ready
    And I click the page
    When a task is due today
    Then a notification says "1 due today"
    When the notification is pressed
    Then the agenda says it is today
    And the address is "/agenda"
    When I go back
    Then the address is "/work.olai"
    And there should be no page errors

  # The chat's place is a pair, not a page: in place on a phone, it is the
  # chat with its question on screen, and Back returns to the outline.
  @scratch:chat @alerts @phone
  Scenario: On a phone chat's "needs you" pressed goes in place, with the question on screen, and Back returns
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And the notification worker is ready
    When I ask the agent "ask later"
    And I close the agent fold
    And the agent is released
    Then a notification says "Waiting on your answer"
    When the notification is pressed
    Then the panel is open at the question
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  # The tabs row off from the start: no strip is drawn, so a press goes in
  # place, and Back walks the window's history.
  @scratch:good @rows-off:tabs
  Scenario: With tabs off a press in the sidebar goes in place
    Given I open the outline "house.olai"
    When I click the outline "garden.olai"
    Then the address is "/garden.olai"
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @scratch:good @rows-off:tabs
  Scenario: With tabs off a page taken in the palette goes in place
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "garden" into the palette
    And I point the palette at outline "garden.olai"
    And I press "Enter"
    Then the address is "/garden.olai"
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @scratch:reader @rows-off:tabs
  Scenario: With tabs off a plugin's key goes in place
    Given I open the outline "book.olai"
    When I approve the plugin "reader"
    Then the sidebar draws the reading section
    When I press "ControlOrMeta+Shift+y"
    Then the open file is "vocabulary.olai"
    When I go back
    Then the address is "/book.olai"
    And there should be no page errors

  @scratch:journal @alerts @rows-off:tabs
  Scenario: With tabs off a due reminder pressed goes in place, and Back returns
    Given every date is taken off "work.olai"
    And I open the app
    And I open the outline "work.olai"
    And the notification worker is ready
    And I click the page
    When a task is due today
    Then a notification says "1 due today"
    When the notification is pressed
    Then the agenda says it is today
    And the address is "/agenda"
    When I go back
    Then the address is "/work.olai"
    And there should be no page errors

  @scratch:chat @alerts @rows-off:tabs
  Scenario: With tabs off chat's "needs you" pressed goes in place, with the question on screen, and Back returns
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And the notification worker is ready
    When I ask the agent "ask later"
    And I close the agent fold
    And the agent is released
    Then a notification says "Waiting on your answer"
    When the notification is pressed
    Then there is no tab strip
    And pane 0 is showing "/zoom/#kitchen"
    And the chat in front is "kitchen"
    And the panel is open at the question
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @scratch:good
  Scenario: The tabs plugin switched off and on under an open window, with no reload
    Given I open the outline "house.olai"
    And I mark the page
    When I open the plugins panel
    And I switch the plugin "tabs" off
    And I close the plugins panel
    And I click the outline "garden.olai"
    Then there is no tab strip
    And the address is "/garden.olai"
    When I open the plugins panel
    And I switch the plugin "tabs" on
    And I close the plugins panel
    And I click the document "finishes.md"
    Then there are 2 tabs
    And tab 1 is in front
    And the address is "/finishes.md"
    And the page has not reloaded
    And there should be no page errors

  # ── what thirty tabs cost (decision 10) ──────────────────────────────
  #
  # Not judged: the numbers are printed for the reader of the run, on the
  # development build and on the shipped one.

  @scratch:good @shipped-build
  Scenario: Thirty files opened from the sidebar make thirty-one tabs
    Given the vault holds 30 outlines named "many-"
    And I open the outline "house.olai"
    When I open each of the 30 outlines named "many-" from the sidebar
    Then there are 31 tabs
    And I print the time of the last press and the size of the document
    And there should be no page errors

Feature: Going to a place opens it where you are
  A press in the sidebar, a page taken in the palette, and a page a plugin's
  key or command opens all GO TO A PLACE, by one rule that navigation keeps:
  the page replaces what the window shows, and Back returns to what was
  there. A split's panes give way to the one page, and Back brings them back.

  A link inside a page, a breadcrumb, the keys inside a row, `Alt` + click and
  `Alt` + `Shift` + click read on where the reader is, as they always did.

  # ── from the sidebar, with a chat in front ───────────────────────────
  #
  # The chat is a desk: the row's own page and the conversation. Each place
  # the sidebar names opens in the window, and Back returns to the desk.

  @scratch:chat
  Scenario: Now opens in place and Back returns to the chat
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    Then pane 1 is showing "/chat/install"
    When I follow the agenda link
    Then the Now page is drawn
    And there are 2 panes
    And pane 0 is showing "/zoom/#install"
    When I go back
    Then pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: Inbox opens in place and Back returns to the chat
    Given I rewrite "_olai/Inbox.olai" as:
      """
      {"id":"captured","ord":"a0","title":"a line captured earlier"}
      """
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I open the Inbox from the sidebar
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/_olai/Inbox.olai"
    When I go back
    Then pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: Today opens in place and Back returns to the chat
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I follow the Today row
    Then the day open is today
    And there are 2 panes
    And pane 0 is showing "/zoom/#install"
    When I go back
    Then pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: A file opens in place and Back returns to the chat
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I click the outline "yard.olai"
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/yard.olai"
    When I go back
    Then pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: Trash opens in place and Back returns to the chat
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I open the Trash
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/trash"
    When I go back
    Then pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: Settings opens in place and Back returns to the chat
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I open "_olai/Settings.olai" from the vault group
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/_olai/Settings.olai"
    When I go back
    Then pane 1 is showing "/chat/install"
    And there should be no page errors

  @scratch:chat
  Scenario: A plugin's page opens in place and Back returns to the chat
    Given the vault defines a non-UI host management controller
    And I open the outline "house.olai"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I press the Chats row "install"
    When I go to the plugin "management-controller"
    Then there are 2 panes
    And pane 0 is showing "/zoom/#install"
    And pane 1 is showing "/plugins/management-controller"
    When I go back
    Then pane 1 is showing "/chat/install"
    And there should be no page errors

  # ── the page already on screen ───────────────────────────────────────

  @corpus:good
  Scenario: A press on the page already in front opens nothing and focuses its pane
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    Then there are 2 panes
    And pane 1 is focused
    When I click the outline "garden.olai"
    Then there are 2 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/garden.olai"
    And pane 1 is focused
    And there should be no page errors

  @corpus:good
  Scenario: With three panes in front a press in the sidebar replaces the pane with the caret and Back returns it
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    And I alt-shift-click the document "finishes.md"
    Then there are 3 panes
    When I click the document "kitchen-sink.md"
    Then there are 3 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/garden.olai"
    And pane 2 is showing "/kitchen-sink.md"
    When I go back
    Then there are 3 panes
    And pane 0 is showing "/house.olai"
    And pane 1 is showing "/garden.olai"
    And pane 2 is showing "/finishes.md"
    And there should be no page errors

  # ── the folded strip, a new file, the modifiers ──────────────────────

  @corpus:good
  Scenario: The folded sidebar's icons go to a place as the open sidebar's entries do
    Given I open the outline "house.olai"
    When I collapse the sidebar
    Then the sidebar rail is showing
    When I open the Trash from the rail
    Then pane 0 is showing "/trash"
    When I open Now from the rail
    Then the Now page is drawn
    # The rail's **Now** icon is the column's **Now** row folded down, so it
    # goes where that row goes: the front page, where the agenda is a part.
    And pane 0 is showing "/"
    When I go back
    Then pane 0 is showing "/trash"
    When I open the Trash from the rail
    Then pane 0 is showing "/trash"
    And there should be no page errors

  @scratch:good
  Scenario: A new file made with the + opens in place
    Given I open the outline "house.olai"
    When I open the new outline box
    And I fill the new outline box with "made-here.olai"
    And I press "Enter"
    Then the new outline box is gone
    And the address is "/made-here.olai"
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @corpus:good
  Scenario: Alt + click and Alt + Shift + click in the sidebar add a pane
    Given I open the outline "house.olai"
    When I alt-click the outline "garden.olai"
    Then there are 2 panes
    And pane 1 is showing "/garden.olai"
    When I alt-shift-click the document "finishes.md"
    Then there are 3 panes
    And there should be no page errors

  # ── from the palette and the keys ────────────────────────────────────

  @corpus:good
  Scenario: A file found in the palette and taken with Enter opens in place
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "garden" into the palette
    And I point the palette at outline "garden.olai"
    And I press "Enter"
    Then the address is "/garden.olai"
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @corpus:good
  Scenario: A file found in the palette and taken with the pointer opens in place
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "garden" into the palette
    And I press the palette row "hit-garden.olai"
    Then the address is "/garden.olai"
    And there should be no page errors

  @corpus:good
  Scenario: A row found in the palette opens its page in place
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "hinges" into the palette
    And I press the palette row "hit-#hinges"
    Then there are 1 panes
    And pane 0 is showing "/house.olai"
    And the node "hinges" is focused
    And there should be no page errors

  @corpus:good
  Scenario: Go to Agenda and Go to today each go in place
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "Go to Agenda" into the palette
    And I press "Enter" in the palette
    Then the Now page is drawn
    # The palette's **Go to Agenda** asks for the part by name, which is the
    # one address that unfolds it.
    And the agenda part is unfolded
    When I press the palette shortcut
    And I type "Go to today" into the palette
    And I press "Enter" in the palette
    Then the day open is today
    When I press the palette shortcut
    And I type "Go to Agenda" into the palette
    And I press "Enter" in the palette
    Then the Now page is drawn
    And the agenda part is unfolded
    And there should be no page errors

  @scratch:reader
  Scenario: A plugin's key and a plugin's command each open their page in place
    Given I open the outline "book.olai"
    When I approve the plugin "reader"
    Then the sidebar draws the reading section
    When I press "ControlOrMeta+Shift+y"
    Then the open file is "vocabulary.olai"
    When I go back
    Then the address is "/book.olai"
    When I press the palette shortcut
    And I type "Start review" into the palette
    And I press "Enter" in the palette
    Then the reader's own page is drawn at "review"
    When I go back
    Then the address is "/book.olai"
    And there should be no page errors

  # The palette's New plugin lands on the plugin's page, a page taken in the
  # palette like any other.
  @scratch:plugins
  Scenario: With a chat in front, the palette's New plugin opens the plugin's page in place
    Given I open the outline "colours.olai"
    And I open the "claude" agent on node "amber"
    And the node agent's fold is ready
    And I press the Chats row "amber"
    Then pane 1 is showing "/chat/amber"
    When I press the palette shortcut
    And I open New plugin from the palette
    And I type "draws a tiny bar beside any number" into the palette box
    And I press "Enter" in the palette
    And I name the plugin "Bar beside"
    And I accept the name
    Then the address is "/s/zoom%2F%23amber/plugins%2Fbar-beside/chat%2Fplugins%2Fbar-beside%2FREADME.md"
    And pane 0 is showing "/zoom/#amber"
    And pane 1 is showing "/plugins/bar-beside"
    And there should be no page errors

  # The step row is the `test-palette` fixture's level, the same door every
  # plugin's levels use.
  @scratch:good @rows-on:test-palette
  Scenario: A palette row that is not a place does what it did and leaves the address alone
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "Keyboard shortcuts" into the palette
    And I press "Enter" in the palette
    Then the shortcuts are showing
    And the address is "/house.olai"
    When I press "Escape"
    Then the shortcuts are put away
    When I press the palette shortcut
    And I type "test lev" into the palette
    And I press "Enter" in the palette
    Then the palette path is "test-levels"
    And the address is "/house.olai"
    And there should be no page errors

  @corpus:good
  Scenario: Zoom in and zoom out by key stay in their pane
    Given I open the outline "house.olai"
    When I click the title of "handles"
    And I press "Alt+,"
    Then the address is "/zoom/#install"
    When I click the title of "handles"
    And I press "Alt+."
    Then the address is "/zoom/#handles"
    And there should be no page errors

  # ── a notification's press ───────────────────────────────────────────
  #
  # A press on a notification is going to a place, like a press in the
  # sidebar. It is pressed outside any pane, and it replaces the window: each
  # of these has a chat in front when it is pressed.

  @scratch:journal @alerts
  Scenario: A due reminder pressed with a chat in front opens Now in place, and Back returns to the chat
    Given every date is taken off "work.olai"
    And I open the app
    And I open the outline "work.olai"
    And I open the "claude" agent on node "deck"
    And the node agent's fold is ready
    And I press the Chats row "deck"
    Then pane 1 is showing "/chat/deck"
    And the notification worker is ready
    And I click the page
    When a task is due today
    Then a notification says "1 due today"
    When the notification is pressed
    Then the agenda says it is today
    And there are 2 panes
    And pane 0 is showing "/now/agenda"
    And pane 1 is showing "/chat/deck"
    When I go back
    Then pane 0 is showing "/zoom/#deck"
    And pane 1 is showing "/chat/deck"
    When the notification is pressed
    Then pane 0 is showing "/now/agenda"
    And pane 1 is showing "/chat/deck"
    And there should be no page errors

  # The chat that needs you is a chat pressed: it opens where the reader is,
  # and Back returns to the page that was there.
  @scratch:chat @alerts
  Scenario: Chat's "needs you" pressed with another page in front opens the chat, and Back returns to that page
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And the notification worker is ready
    When I ask the agent "ask later"
    And I close the agent fold
    And I click the outline "yard.olai"
    Then the address is "/yard.olai"
    When the agent is released
    Then a notification says "Waiting on your answer"
    When the notification is pressed
    Then pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    And the panel is open at the question
    # ALREADY IN FRONT: nothing moves.
    When the notification is pressed
    Then pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    When I go back
    Then the address is "/yard.olai"
    And there should be no page errors

  # The plugin's page is read once while it is built, which is this
  # scenario's wait for the files to reach the serve.
  @scratch:plugins @alerts
  Scenario: A plugin's alert pressed with a chat in front opens the plugin's page in place, and pressed again stays there
    Given I open the outline "colours.olai"
    And the notification worker is ready
    And I open the "claude" agent on node "amber"
    And the node agent's fold is ready
    And I press the Chats row "amber"
    Then pane 1 is showing "/chat/amber"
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
    And pane 0 is showing "/zoom/#amber"
    And pane 1 is showing "/plugins/timer"
    When I press the Chats row "amber"
    Then there are 2 panes
    And pane 0 is showing "/zoom/#amber"
    And pane 1 is showing "/chat/amber"
    When the terminal agent runs the plugin "timer"
    Then the Plugins row "timer" is "review"
    And the notification is titled "Timer is ready for you"
    When the notification is pressed
    Then the plugin page is about "timer"
    And pane 0 is showing "/zoom/#amber"
    And pane 1 is showing "/plugins/timer"
    When the notification is pressed
    Then the plugin page is about "timer"
    And there should be no page errors

  # ONE DOOR for "take me to the chat that needs me", by the human's decision:
  # the key and the notification's press both open the next chat waiting in
  # the Chats list's order after the one in front, which may be another chat
  # than the one the banner names.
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
    # ONE WAITING: both open the same chat.
    When I press "ControlOrMeta+j"
    Then pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    When I click the outline "yard.olai"
    And the notification is pressed
    Then pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    # TWO WAITING, `order` asking after `kitchen`. From the same page in
    # front, the key and the press open the same chat: `kitchen`, first in
    # the list. `order` asks at once (`askstrict`), so no second release.
    When I open the address "/house.olai"
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "hello"
    Then the agent is idle
    When I ask the agent "askstrict"
    Then the chat shows a question
    When I close the agent fold
    Then the agent "order" stands "needs-you"
    When I press "ControlOrMeta+j"
    Then pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    # PRESSED AGAIN FROM THERE, each goes on to the other waiting chat.
    When I press "ControlOrMeta+j"
    Then pane 0 is showing "/zoom/#order"
    And pane 1 is showing "/chat/order"
    When I click the outline "yard.olai"
    And I press "ControlOrMeta+j"
    Then pane 0 is showing "/zoom/#kitchen"
    And pane 1 is showing "/chat/kitchen"
    And there should be no page errors

  # ── on a phone ───────────────────────────────────────────────────────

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
    And the address is "/now/agenda"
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

  # ── on a desk ────────────────────────────────────────────────────────

  @scratch:good
  Scenario: A press in the sidebar goes in place
    Given I open the outline "house.olai"
    When I click the outline "garden.olai"
    Then the address is "/garden.olai"
    When I go back
    Then the address is "/house.olai"
    And there should be no page errors

  @scratch:reader
  Scenario: A plugin's key goes in place
    Given I open the outline "book.olai"
    When I approve the plugin "reader"
    Then the sidebar draws the reading section
    When I press "ControlOrMeta+Shift+y"
    Then the open file is "vocabulary.olai"
    When I go back
    Then the address is "/book.olai"
    And there should be no page errors

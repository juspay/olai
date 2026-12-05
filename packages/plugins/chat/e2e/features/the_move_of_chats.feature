@scratch:move-chats
Feature: The one-time move of chats onto their notes
  A vault written by the earlier phase holds chat rows under `_olai/Inbox.olai`
  › Chats whose TITLE is an address — `[plan](/notes/plan.md)` — standing in for
  the place they are about. A note carries its own tie now, so the first
  reading of such a vault moves it: the note gets `chat-agent-session` and
  nothing else, and the row that was standing in for it gives up its
  property. The row itself is never moved, retitled or deleted, and everything
  that was never a stand-in is left completely alone.

  It runs once, before anything else writes a binding, and running it twice is
  running it once: a restart finds nothing left to do.

  Scenario: The first reading moves a stand-in's chat onto its note, and leaves everything else
    Given I open the app
    # THE NOTE HAS THE TIE NOW, and that one key is the whole of what it was
    # given: where a chat is drawn is not a fact about the file.
    Then the note "notes/plan.md" carries the tie "claude:fake-session-1" and nothing else
    # ...and the row it came from is still there, with its memory under it and
    # no agent of its own.
    And the chat row "plan-row" is still titled "[plan](/notes/plan.md)" with 2 children and no agent
    # NOTHING ELSE MOVED: an outline is not a note, an ordinary chat row never
    # stood in for anything, and a note that already had a different tie keeps
    # it — so its row keeps its agent too, and the two are left to the person.
    And the chat row "house-row" keeps the agent "claude:fake-session-2"
    And the chat row "ordinary-row" keeps the agent "claude:fake-session-3"
    And the chat row "kept-row" keeps the agent "claude:fake-session-4"
    And the note "notes/kept.md" carries the tie "claude:fake-session-9" and nothing else
    And there should be no page errors

  Scenario: Restarting the server changes nothing more
    Given I open the app
    Then the note "notes/plan.md" carries the tie "claude:fake-session-1" and nothing else
    When the server stops
    And the server starts again on the same port
    And I open the app
    Then the note "notes/plan.md" carries the tie "claude:fake-session-1" and nothing else
    And the chat row "plan-row" is still titled "[plan](/notes/plan.md)" with 2 children and no agent
    And the chat row "house-row" keeps the agent "claude:fake-session-2"
    And the chat row "ordinary-row" keeps the agent "claude:fake-session-3"
    And the chat row "kept-row" keeps the agent "claude:fake-session-4"
    And the note "notes/kept.md" carries the tie "claude:fake-session-9" and nothing else
    And there should be no page errors

  # ...AND A ROW THAT KEPT ITS AGENT IS NAMED THE WAY THE OUTLINE DRAWS IT.
  # `[house](/house.olai)` is a title written as one link, so what a person
  # reads is `house` — in the sidebar's Chats and on the chat's own page, both
  # of which take the name off the one roster row the server publishes.
  Scenario: A chat left on its row is called by its link's label
    Given I open the app
    Then the Chats row "house-row" reads "house" with no file mark
    # A title that is prose is itself, which is the same rule read the other way.
    And the Chats row "ordinary-row" reads "an ordinary chat" with no file mark
    When I press the Chats row "house-row"
    Then the chat page is about the node "house-row" named "house" in "_olai/Inbox.olai"
    And there should be no page errors

  # ...AND SO IS THE LIST THAT OFFERS A NEW CHAT. `[loft](/attic.olai)` names
  # no note, so the move leaves that row alone with its tie; the palette's
  # item level asks the server which node or note a chat can be about, and the
  # answer names a row the way the outline draws it. A person then types what
  # they can see rather than the markdown underneath it.
  Scenario: New chat lists a row left behind by its link's label
    Given I open the app
    When I press new chat in Chats
    And I type "loft" into the palette
    Then the new chat item "loft-row" is named "loft"
    When I type "attic" into the palette
    Then the new chat items do not include "loft-row"
    And there should be no page errors

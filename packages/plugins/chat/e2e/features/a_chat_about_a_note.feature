@scratch:chat
Feature: A chat about a note
  A conversation can be ABOUT a note — a `.md` file — and the tie lives in that
  note's own front matter: `chat-agent-session`, beside the prose, where a
  person can read it and a `git pull` carries it. Nothing is filed anywhere
  else. The note's page says so in one line at the top: how its chat stands and
  the way into it, in the pane beside the page. Where there is no chat yet that
  line offers one — a box — and the palette offers a second door. Both start
  the same thing, with the first message delivered once, both open the
  conversation beside the note, and both go away the moment that note has a
  chat.

  Scenario Outline: A note with no chat offers one, and what it starts opens beside <screen>
    Given the vault holds "notes/plan.md" saying "# Plan\n\nThe cabinets land on Tuesday."
    And I open the document "notes/plan.md"
    Then the document open is "notes/plan.md"
    And the note line is about the note "notes/plan.md"
    And the line offers to chat about "plan"
    And the line never says "Inbox"
    When I ask about this page "when do the cabinets land"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And no chat is filed under the Inbox
    # WHAT IT STARTED OPENS BESIDE THE NOTE — once, on this press: the page
    # never opens a pane by itself.
    And the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    # ONCE: the server delivers the door's first message, and a second delivery
    # would draw a second answer under the same words.
    And the agent has answered "when do the cabinets land" exactly once
    And there should be no page errors

    Examples:
      | screen  |
      | desktop |
    @phone
    Examples:
      | screen |
      | phone  |

  # ...AND THE NOTE'S OWN LINE SAYS WHERE THE CONVERSATION WENT, which is the
  # drawn-once rule read from the other side.
  Scenario: The line says the chat is beside, and offers no box once there is one
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When I ask about this page "when do the cabinets land"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I focus pane 0
    Then the line stands on the chat "plan-chat"
    And the line says the chat is shown beside
    And the line offers no chat box
    And the conversation is drawn once
    And there should be no page errors

  # ONE NOTE, ONE CHAT, and a second note has its own: the tie is a property of
  # the FILE, so two notes never share a conversation.
  Scenario: A second note has a chat of its own
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan"
    And the vault holds "notes/yard.md" saying "# Yard"
    And I open the document "notes/plan.md"
    When I ask about this page "about the plan"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page is about the note "notes/plan.md" named "plan"
    When I focus pane 0
    And I open the document "notes/yard.md"
    Then the note line is about the note "notes/yard.md"
    And the line offers to chat about "yard"
    When I ask about this page "about the yard"
    Then the note "notes/yard.md" carries a chat as "yard-chat"
    And the chat page is about the note "notes/yard.md" named "yard"
    And the agent has answered "about the yard" exactly once
    And the note "notes/plan.md" carries a chat as "plan-chat"
    And there should be no page errors

  Scenario: The palette is the second door, and it closes once this note has a chat
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When I press the palette shortcut
    Then the palette offers a chat about this page
    When I open chat about this page from the palette
    Then the palette placeholder is "Ask about plan…"
    And the palette footer mentions "Start chat"
    When I type "which hinges did we pick" into the palette
    And I press the palette submit
    # The server delivers the first message before it answers, so the level is
    # still up while that turn runs: the file on disk is what says it landed.
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the command palette is closed
    # ...and the palette's door opens the conversation beside the note too.
    And the chat page is about the note "notes/plan.md" named "plan"
    And the agent has answered "which hinges did we pick" exactly once
    When I press the palette shortcut
    Then the palette offers no chat about this page
    And there should be no page errors

  # A NOTE HAS ONE CHAT, and the door is what keeps it that way: the moment
  # somebody else's tab (or a `git pull`) ties a chat to this note, every door
  # here withdraws rather than offering a second one.
  Scenario: A chat tied from somewhere else closes every door on this note
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When another writer ties a chat to the note "notes/plan.md" as "theirs"
    Then the line offers no chat box
    # ... and the page did not open it: a chat it did not start is one line
    # saying how it stands until somebody presses it.
    And the line stands on the chat "theirs"
    When I press the palette shortcut
    Then the palette offers no chat about this page
    And no chat is filed under the Inbox
    And there should be no page errors

  # A CLOSE THE PERSON MADE IS NOT A TIE SOMEBODY ELSE TOOK AWAY. **Close the
  # chat** takes the tie off this note, which is what it says it costs — so
  # the page it was drawn on says what any page for a note with no chat says:
  # here is a box to start one. Saying the front matter lost the tie would
  # blame an outside writer for the person's own press, and *Tie it to plan
  # again* would offer back the one thing the press was told it gives up.
  Scenario: Closing a note's chat leaves its page offering a start, not a way back
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    When I close the chat from the chat page
    Then the chat page offers to chat about "plan"
    And the chat page never offers to tie it again
    And the note "notes/plan.md" has no chat
    And there should be no page errors

  # ...AND A TIE SOMEBODY ELSE TOOK AWAY IS NOT A CLOSE, on a page where
  # NOTHING HAS HAPPENED since it was drawn. The page remembers which
  # conversation it is reading from the frame it opens on, so a quiet chat —
  # one nobody has said anything in, whose list has not moved since the tab
  # got it — still has its way back when the front matter loses the key. A
  # page that only remembered on the NEXT list to arrive would show the box
  # that starts a second chat, and the way back would be gone.
  Scenario: A quiet chat page offers the way back when the tie goes from outside
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the outline "house.olai"
    When I press the Chats row "plan-chat"
    Then the chat page is about the note "notes/plan.md" named "plan"
    And the chat page conversation is ready
    # AWAY AND BACK: this tab already holds the chat list and the conversation
    # is already awake, so the page that comes back is drawn from what the tab
    # has and nothing arrives after it.
    When I go back
    And I open the address "/chat/notes/plan.md"
    Then the chat page is about the note "notes/plan.md" named "plan"
    When the vault holds "notes/plan.md" saying "# Plan\n\nrewritten by its own agent"
    Then the chat page says "plan" no longer names this conversation
    And the chat page offers no chat box
    When I press tie it again
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And there should be no page errors

  Scenario: The agent is told which note the conversation belongs to
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When I ask about this page "read it and tell me"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And the chat page's first message names the note "notes/plan.md"
    # WHEN TO READ IT, not "before every answer": before answering from the
    # note or changing it, keeping the note's version — and the cheap read
    # that answers the version alone says whether what it read still stands.
    And the chat page's first message says to check the note "notes/plan.md" before answering from it
    And there should be no page errors

  # OLAI'S NOTE UNDER THE FIRST MESSAGE folds to one line, as a node's does,
  # and names what the chat is about: a note.
  Scenario: Olai's note under a note's first message is one folded line that says note
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When I ask about this page "name plan"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And the agent is idle
    And olai's line under my message says "olai told the agent how to use this note" and is closed
    And olai's line is a button named "olai told the agent how to use this note" that is shut

  # THE NOTE'S REMINDER, on its Nth message. A long conversation compacts and
  # drops the first message's preamble, so every Nth message carries one line:
  # answer from the note only as it stands now, check its version, read again
  # if it moved or the text is gone. Three here (`@remind-every:3`).
  @remind-every:3
  Scenario: A note's agent is reminded to check the note on its Nth message
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When I ask about this page "question one"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the agent has answered "question one" exactly once
    When I ask the agent "question two"
    And the agent has answered "question two" exactly once
    Then the agent was reminded to check its note 0 times
    When I ask the agent "question three"
    And the agent has answered "question three" exactly once
    Then the agent was reminded to check its note 1 time
    # ...and it is the note's reminder, never the node agent's writing rule.
    And the agent was reminded of its writing rule 0 times
    When I ask the agent "question four"
    And the agent has answered "question four" exactly once
    Then the agent was reminded to check its note 1 time
    And there should be no page errors

  # A REFUSED START KEEPS THE WORDS. The agent will not start, so there is no
  # conversation to put them in — and a box that cleared itself would have
  # thrown away the only copy. NOTHING IS WRITTEN INTO THE NOTE either: a
  # refusal ties nothing, so the person's file is left exactly as it was and
  # the door is still the door. Retrying from that same box ties the one chat.
  Scenario: A refused start keeps the words in the line's box and sends once when it can
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    And the agent refuses to new a conversation
    When I ask about this page "what is left to decide"
    Then the chat box in the line is refused with "this agent will not start a conversation in this directory"
    And the chat box in the line holds "what is left to decide"
    And there are 1 panes
    When I send the line box again
    Then the chat box in the line is refused with "this agent will not start a conversation in this directory"
    And the chat box in the line holds "what is left to decide"
    And the note "notes/plan.md" has no chat
    When the agent will new a conversation again
    And I send the line box again
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And the agent has answered "what is left to decide" exactly once
    And no chat is filed under the Inbox
    And there should be no page errors

  Scenario: The palette's door keeps the words too, and its retry ties no second chat
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    And the agent refuses to new a conversation
    When I press the palette shortcut
    And I open chat about this page from the palette
    And I type "which hinges did we pick" into the palette
    And I press the palette submit
    Then the palette says "this agent will not start a conversation in this directory"
    And the new chat draft is "which hinges did we pick"
    And the note "notes/plan.md" has no chat
    When the agent will new a conversation again
    And I press the palette submit
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the command palette is closed
    And the chat page conversation is ready
    And the agent has answered "which hinges did we pick" exactly once
    And there should be no page errors

  # A START THAT STOPPED AT SIGN-IN is not a refusal: the note's tie is there,
  # and what it is missing is a conversation. So the door closes — this note
  # has its chat — and the words wait for it rather than going back into the
  # door's box. They are not sent by themselves.
  @claude @signin
  Scenario: A start that stops at sign-in keeps the words for the conversation the sign-in opens
    Given the agent needs a sign-in
    And the vault holds "notes/plan.md" saying "# Plan"
    And I open the document "notes/plan.md"
    When I ask about this page "sign in first"
    Then the note "notes/plan.md" waits for a chat as "plan-chat"
    # The chat page opened beside the note, and the sign-in is on it.
    And the chat page is about the note "notes/plan.md" named "plan"
    And the panel offers a sign-in
    When I press the sign-in for "claude-ai-login"
    And I type "123456" into the sign-in
    Then the chat page conversation is ready
    And the chat input reads "sign in first"
    # NOT SENT BY THEMSELVES: nothing was answered until the person pressed.
    And the agent has said nothing yet
    When I send the chat message
    Then the agent has answered "sign in first" exactly once
    And the chat input reads ""
    And there should be no page errors

  # OPENING A NOTE WAKES NOTHING. The line is drawn from the roster: it says
  # how the chat there stands and reads nothing at all, so the agent is still
  # asleep after the page has been opened and left.
  Scenario: A note whose chat is asleep leaves it asleep until the line is pressed
    Given the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "theirs"
    And I open the document "notes/plan.md"
    Then the note line is about the note "notes/plan.md"
    And the line stands on the chat "theirs"
    And the line stands "asleep"
    And the agent "theirs" stands "asleep"
    # AWAY AND BACK, with nothing woken in between. The other document opens
    # in a tab of its own, and the note's tab is the way back.
    When I click the document "finishes.md"
    Then the document open is "finishes.md"
    When I press tab 0
    Then the document open is "notes/plan.md"
    And the agent "theirs" stands "asleep"
    # ...and the press is what opens it, in the pane beside the note.
    When I open the chat from the line
    Then pane 1 is showing "/chat/notes/plan.md"
    And the chat page conversation is ready
    And the agent "theirs" stands "idle"
    And there should be no page errors

  # AN AGENT CANNOT SEAT ITSELF. `chat-agent-session` is a string-reserved key,
  # and the write fence refuses a document write that puts one into a note's
  # front matter (or takes one away) — so an agent can neither give itself a
  # chat nor drop its own tie.
  #
  # AND THE REFUSAL SAYS WHICH KEY AND WHY, not only which file: an agent told
  # "notes/plan.md" and nothing more has been told that something it wrote was
  # refused, which leaves it to guess what — and an agent's guess is to try
  # again another way. The key, the reason the key itself declares, and the
  # place it was refused in, which for a note is the front matter.
  Scenario: An agent cannot write the tie into a note
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the app
    And a terminal agent is connected to the served directory
    When the terminal agent rewrites "notes/plan.md" expecting "# Plan\n", as "---\nchat-agent-session: claude:sneaky\n---\n# Plan\n"
    Then the terminal refusal says "notes/plan.md"
    And the terminal refusal says "`chat-agent-session` is a property this door may not write"
    And the terminal refusal says "it is what ties a conversation to a node or a note"
    And the terminal refusal says "in `notes/plan.md`'s front matter as anywhere else"
    And the note "notes/plan.md" has no chat
    And there should be no page errors

  # ...AND NOT THROUGH ONE PASSAGE EITHER. The fence reads the text a write
  # would leave, so an edit that quotes three words and slips a front-matter
  # block above them is judged by the whole note it would make.
  Scenario: An agent cannot write the tie into a note through an edit
    Given the vault holds "notes/plan.md" saying "# Plan"
    And I open the app
    And a terminal agent is connected to the served directory
    And I remember the served bytes of "notes/plan.md"
    When the terminal agent tries "markdown_edit" with:
      """
      {"file":"notes/plan.md","old":"# Plan","new":"---\nchat-agent-session: claude:sneaky\n---\n# Plan"}
      """
    Then the terminal refusal says "notes/plan.md"
    And the terminal refusal says "`chat-agent-session` is a property this door may not write"
    And the served bytes of "notes/plan.md" are unchanged
    And the note "notes/plan.md" has no chat
    And there should be no page errors

  # THE ISSUE'S OWN WORKFLOW, through the chat's own door rather than a
  # terminal's: the document's chat reads the version alone, changes one
  # passage at it, and every other byte — the tie in the front matter
  # included — is what it was. The open page draws the new words in place.
  Scenario: A document's chat changes one passage of its document
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan\n\nThe cabinets land on Tuesday."
    And I open the document "notes/plan.md"
    And I mark the page
    When I ask about this page "first question"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the agent has answered "first question" exactly once
    When I remember the served bytes of "notes/plan.md"
    And I ask the agent "passage notes/plan.md from on Tuesday to on **Thursday**"
    Then the agent has answered "edit: notes/plan.md" exactly once
    And the served bytes of "notes/plan.md" are the remembered ones with "on Tuesday" replaced by "on **Thursday**"
    And the note "notes/plan.md" carries a chat as "plan-chat"
    And the document renders bold text "Thursday"
    And the page has not reloaded
    And there should be no page errors

  # ...AND THAT DOOR IS FENCED TOO: the same chat, editing its own tie through
  # one passage, is refused by the key's name, and the file is as it was.
  Scenario: A document's chat cannot move its own tie through an edit
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/plan.md" saying "# Plan\n\nThe cabinets land on Tuesday."
    And I open the document "notes/plan.md"
    When I ask about this page "first question"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the agent has answered "first question" exactly once
    When I remember the served bytes of "notes/plan.md"
    And I ask the agent "passage notes/plan.md from chat-agent-session: to chat-agent-session: sneaky-"
    Then the agent has answered "`chat-agent-session` is a property this door may not write" exactly once
    And the served bytes of "notes/plan.md" are unchanged
    And the note "notes/plan.md" carries a chat as "plan-chat"
    And there should be no page errors

  # ...BUT `chat-opens` IS NOT THE TIE, and is nobody's reservation any more.
  # An older olai wrote that key beside the tie to say where a note's chat
  # opened; this one neither reads it nor writes it, so what is left in a file
  # somebody pulled is an ordinary key of their front matter: a terminal agent
  # may rewrite it like any other, and the note draws it like any other. The
  # TIE is still drawn nowhere — the line at the top of the page already says
  # there is a chat, and `chat-agent-session claude:fake-session-1` under the
  # title is the same fact spelled for a machine.
  Scenario: chat-opens is an ordinary key now, and the tie is still no property
    Given the vault holds "notes/plan.md" saying "---\ntopic: kitchen\nchat-agent-session: claude:fake-session-1\nchat-opens: beside\n---\n\n# Plan\n"
    And I open the app
    And a terminal agent is connected to the served directory
    When the terminal agent rewrites "notes/plan.md" expecting "---\ntopic: kitchen\nchat-agent-session: claude:fake-session-1\nchat-opens: beside\n---\n\n# Plan\n", as "---\ntopic: kitchen\nchat-agent-session: claude:fake-session-1\nchat-opens: alone\n---\n\n# Plan\n"
    And I open the document "notes/plan.md"
    Then the note line is about the note "notes/plan.md"
    And the document shows the property "topic" holding "kitchen"
    And the document shows the property "chat-opens" holding "alone"
    And the document shows no property "chat-agent-session"
    And there should be no page errors

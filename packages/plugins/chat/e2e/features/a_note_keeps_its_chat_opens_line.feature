@scratch:chat
Feature: A note keeps its chat-opens line
  `chat-opens` is a key olai has no meaning for: a note that carries one was
  written when a switch on the chat page said where that note's chat opened,
  and the files are still on people's disks. Every gesture that REWRITES a
  note's front matter has to carry it through untouched — closing the chat,
  tying it again, the one-time move of a chat off a stand-in row, and a fresh
  start — and the proof is the bytes, read off the file after each of them.

  Scenario: Closing a note's chat leaves its chat-opens line where it was
    Given the vault holds "notes/opens-close.md" saying "# Close"
    And another writer ties a chat to the note "notes/opens-close.md" as "close-chat", keeping its "chat-opens: beside" line
    And I open the outline "house.olai"
    When I press the Chats row "close-chat"
    Then the chat page is about the note "notes/opens-close.md" named "opens-close"
    And the chat page conversation is ready
    # THE CLOSE TAKES THE TIE OFF and rewrites the whole `---` block, which is
    # the write that could lose a key nobody reads.
    When I close the chat from the chat page
    Then the note "notes/opens-close.md" has no chat
    And the file "notes/opens-close.md" still carries the line "chat-opens: beside"
    And there should be no page errors

  # ...AND SO DOES THE WAY BACK. A writer outside olai put the front matter
  # back without the tie and with the line still on it; one press writes the
  # tie in beside it.
  Scenario: Tying a note's chat again leaves its chat-opens line where it was
    Given the vault holds "notes/opens-retie.md" saying "# Retie"
    And another writer ties a chat to the note "notes/opens-retie.md" as "retie-chat", keeping its "chat-opens: beside" line
    And I open the outline "house.olai"
    When I press the Chats row "retie-chat"
    Then the chat page is about the note "notes/opens-retie.md" named "opens-retie"
    And the chat page conversation is ready
    When the vault holds "notes/opens-retie.md" saying "---\nchat-opens: beside\n---\n\n# Retie"
    Then the chat page says "opens-retie" no longer names this conversation
    When I press tie it again
    Then the note "notes/opens-retie.md" carries a chat as "retie-chat"
    And the file "notes/opens-retie.md" still carries the line "chat-opens: beside"
    And there should be no page errors

  # ...AND A FRESH START, which re-points the tie at a conversation that did
  # not exist a moment ago and writes the block again to say so.
  Scenario: A fresh start on a note's chat leaves its chat-opens line where it was
    Given the harness keeps distinct sessions on disk
    And the vault holds "notes/opens-fresh.md" saying "---\nchat-opens: beside\n---\n\n# Fresh"
    And I open the document "notes/opens-fresh.md"
    # THE FIRST START WRITES THE TIE IN beside the line, which is the other
    # write this scenario gets for nothing.
    When I ask about this page "when do the cabinets land"
    Then the note "notes/opens-fresh.md" carries a chat as "fresh-chat"
    And the chat page conversation is ready
    And the file "notes/opens-fresh.md" still carries the line "chat-opens: beside"
    When I remember the tie of the note "notes/opens-fresh.md"
    And I start a fresh session
    Then the note "notes/opens-fresh.md" names a different conversation
    And the file "notes/opens-fresh.md" still carries the line "chat-opens: beside"
    And there should be no page errors

  # ...AND THE ONE-TIME MOVE, the only one of the four nobody presses: a row
  # whose title stood in for the note hands its tie over on the first reading
  # of a serve, and the note it writes into is somebody's file.
  Scenario: The one-time move onto a note leaves its chat-opens line where it was
    Given the vault holds "notes/opens-move.md" saying "---\nchat-opens: beside\n---\n\n# Move"
    And the vault holds the stand-in chat row "move-row" titled "[opens-move](/notes/opens-move.md)" tied to "claude:fake-session-8"
    When the server stops
    And the server starts again on the same port
    And I open the app
    Then the note "notes/opens-move.md" carries a chat as "move-chat"
    And the file "notes/opens-move.md" still carries the line "chat-opens: beside"
    And there should be no page errors

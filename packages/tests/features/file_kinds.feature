@scratch:good
Feature: File kinds follow their claiming rows
  Claims leave and return with their rows; a browser contribution has its own lifetime.

  Scenario: The outline reader withdraws without undoing other rows' applied settings
    Given I rewrite "_olai/Inbox.olai" as:
      """
      {"id":"kind-inbox","ord":"a0","title":"captured"}
      """
    And I rewrite "_olai/Notes.olai" as:
      """
      {"id":"kind-note","ord":"a0","title":"a note"}
      """
    And I open the outline "house.olai"
    And I mark the page
    When I open the plugins panel
    And I switch the plugin "chat" off
    Then the plugin "outline-olai" has a session-only switch ring
    When I switch the plugin "outline-olai" off
    Then every plugin enable switch has a session-only ring
    And the Chats list is absent
    And the configured outline row refuses a mint without writing
    When I close the plugins panel
    Then no outline file is listed
    And the Inbox entry explains the configured row is off
    And the file-kind page says "olai can't open .olai files."
    When I navigate within the tab to "/_olai/Inbox.olai"
    Then the file-kind page says "olai can't open .olai files."
    When I navigate within the tab to "/_olai/Notes.olai"
    Then the file-kind page says "olai can't open .olai files."
    # `/trash` is the one computed page left that is made of rows: the agenda
    # was the other, and it is a part of the Now page now rather than an
    # address with a face of its own.
    When I navigate within the tab to "/trash"
    Then the file-kind page says "the outline-olai row is off"
    When I open the plugins panel
    And I switch the plugin "outline-olai" on
    Then the Chats list is absent
    When I close the plugins panel
    And I navigate within the tab to "/house.olai"
    Then the node "handles" is shown
    And the page has not reloaded
    And there should be no page errors

  @rows-off:outline-olai
  Scenario: A settings file cannot turn its own format reader off
    Given I open the outline "garden.olai"
    Then the node "mint" is shown
    When I open the plugins panel
    Then the plugin "outline-olai" is running
    And the plugin "outline-olai" has a session-only switch ring
    And the settings report the format reader's ignored durable switch
    And there should be no page errors

  Scenario: Withdrawing a PDF claim removes its files and media access
    Given I open the address "/reports/q3.pdf"
    Then the pdf drawn is "reports/q3.pdf"
    When I mark the page
    And I open the plugins panel
    And I switch the plugin "pdf" off
    And I close the plugins panel
    Then no PDF file is listed
    And fresh heads exclude "reports/q3.pdf"
    And media for "reports/q3.pdf" answers 404
    And the file-kind page says "olai can't open .pdf files."
    When I open the plugins panel
    And I switch the plugin "pdf" on
    And I close the plugins panel
    Then the pdf drawn is "reports/q3.pdf"
    And media for "reports/q3.pdf" answers 200
    And fresh heads include "reports/q3.pdf"
    And the page has not reloaded
    And there should be no page errors

  Scenario: A PDF page survives the Files row and its glyph returns without reload
    Given I open the address "/house.olai"
    And I mark the page
    When I open the plugins panel
    And I switch the plugin "files" off
    And I close the plugins panel
    And I navigate within the tab to "/reports/q3.pdf"
    Then the pdf drawn is "reports/q3.pdf"
    And the directory feature "files" is absent in this tab
    When I open the plugins panel
    And I switch the plugin "files" on
    And I close the plugins panel
    Then the directory feature "files" is present in this tab
    And the PDF row has its contributed glyph
    And the page has not reloaded
    And there should be no page errors

  Scenario: Navigation withdrawal removes the tree and rail while the PDF glyph component survives
    Given the vault defines a non-UI host management controller
    And I open the address "/reports/q3.pdf"
    And I approve the plugin "management-controller"
    And I open the plugins panel
    And I close the plugins panel
    And I mark the page
    When the non-UI controller sets plugin "navigation" off
    Then the directory tree and rail are absent
    When the non-UI controller sets plugin "navigation" on
    Then the pdf drawn is "reports/q3.pdf"
    And the PDF row has its contributed glyph
    And the page has not reloaded
    And there should be no page errors

  Scenario: An unclaimed file is neither listed nor admitted by a tool
    Given I rewrite "notes.org" as:
      """
      * Not a registered format
      """
    And I open the address "/notes.org"
    Then the file-kind page says "olai can't open .org files."
    And the unclaimed file "notes.org" is absent and refused by the outline tool
    And there should be no page errors

  # juspay/olai#720: a file named `UPPER.MD` was not listed and its address
  # said "Page not found". Capitals in a suffix decide nothing, for any kind,
  # so this walks the whole of what a document is for — listed, opened at its
  # own address, edited, linked to — with the suffix in capitals throughout.
  # The page is the half a lookup-only fix misses: the file is listed, and its
  # page still does not load unless the markdown row agrees the file is its
  # own. The save has to land in the file that was opened rather than mint a
  # lower-case twin beside it.
  Scenario: A document whose suffix is in capitals is listed, opened, edited and linked to
    Given I rewrite "notes/UPPER.MD" as:
      """
      # Upper

      The **loud** one.
      """
    And I rewrite "notes/pointer.md" as:
      """
      # Pointer

      See [the loud one](UPPER).
      """
    When I open the address "/notes/UPPER.MD"
    Then the document open is "notes/UPPER.MD"
    And the document renders bold text "loud"
    And the document link "notes/UPPER.MD" reads "UPPER"
    Given I mark the page
    When I start editing the document
    Then the document editor holds text containing "loud"
    When I retype the document as:
      """
      # Upper

      The **quiet** one, after all.
      """
    And I save the document
    Then the document renders bold text "quiet"
    And the document editor is gone
    And the file "notes/UPPER.MD" still carries the line "The **quiet** one, after all."
    And the served folder "notes" holds exactly the files "UPPER.MD, palette.md, pointer.md"
    When I click the document "notes/pointer.md"
    Then the document open is "notes/pointer.md"
    And the document link "the loud one" is not marked dead
    When I click the document link "the loud one"
    Then the document open is "notes/UPPER.MD"
    And the address is "/notes/UPPER.MD"
    And the page has not reloaded
    And there should be no page errors

  Scenario: Two convention files with the same stem are ambiguous
    Given I rewrite "_olai/Trash.olai" as:
      """
      {"id":"kind-trash-one","ord":"a0","title":"one"}
      """
    And I rewrite "_olai/TRASH.olai" as:
      """
      {"id":"kind-trash-two","ord":"a0","title":"two"}
      """
    And I open the outline "house.olai"
    Then the directory reports both ambiguous Trash convention files

  Scenario: Reconnecting takes fresh claims before drawing the returning tree
    Given I open the address "/reports/q3.pdf"
    And I mark the page
    When the browser goes offline
    Then the connection is "reconnecting"
    When the PDF row is disabled in the settings file
    And media for "reports/q3.pdf" answers 404
    And the browser comes back online
    Then the connection is "live"
    And no PDF file is listed
    And fresh heads exclude "reports/q3.pdf"
    And the file-kind page says "olai can't open .pdf files."
    When I open the plugins panel
    And I switch the plugin "pdf" on
    And I close the plugins panel
    Then the PDF row has its contributed glyph
    And the pdf drawn is "reports/q3.pdf"
    And fresh heads include "reports/q3.pdf"
    And the page has not reloaded
    And there should be no page errors

  Scenario: A held outline with its renderer absent names the missing browser contribution
    Given I open the outline "house.olai"
    And I mark the page
    When I open the plugins panel
    And I switch the plugin "outlines" off
    And I close the plugins panel
    Then the file-kind page says "This page can't be opened"
    And the file-kind page says "The plugin that opens outlines is turned off."
    And the held file "house.olai" has the plain-file fallback
    When I open the plugins panel
    And I switch the plugin "outlines" on
    And I close the plugins panel
    Then the node "handles" is shown
    And the page has not reloaded
    And there should be no page errors

  Scenario: A PDF page opens with Markdown switched off
    Given I open the address "/house.olai"
    And I mark the page
    When I open the plugins panel
    And I switch the plugin "markdown" off
    Then the plugin "markdown" is off without prose
    And I close the plugins panel
    And I navigate within the tab to "/reports/q3.pdf"
    Then the pdf drawn is "reports/q3.pdf"
    And the page has not reloaded
    And there should be no page errors

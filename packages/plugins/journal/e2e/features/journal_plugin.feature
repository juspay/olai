@scratch:good @rows:vault,olai,chat,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins
Feature: The journal is one optional plugin
  Scenario: A serve without journal is an outliner with no journal faces
    Given I open the outline "house.olai"
    Then the journal chrome is absent
    And the connection is "live"

    When I open today
    Then no journal page is drawn
    # `/agenda` is the journal's claim and the only agenda address a reader
    # could still have: with the row away nobody claims it, so it is the front
    # page's kindness rather than a page of this row's.
    When I open the old agenda address
    Then no journal page is drawn

    When I press the palette shortcut
    Then the palette does not offer "Go to today"
    And the palette does not offer "Go to Agenda"
    And there should be no page errors
